package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Pure (side-effect free) rules that decide the result of an IN_PROGRESS 1vs1 match. Everything it reads
 * is either stored in the DB ({@code started_at}, {@code duration_seconds}, the submissions'
 * {@code submitted_at}/{@code judged_at}) or passed in, so the same inputs always give the same decision,
 * also after a backend restart.
 *
 * <p>Rules, checked in this order:
 * <ol>
 *   <li><b>ACCEPTED (GĐ-02).</b> Only submissions made before the end of the match count. The winner is the
 *       owner of the ACCEPTED submission with the earliest {@code submitted_at} (ties: lowest id), not the
 *       first verdict to come back: judging is asynchronous, so a later submission can be judged first.
 *       If the opponent still has a submission that was submitted <i>earlier</i> and is QUEUED/RUNNING, it
 *       could still become the first AC, so the decision {@link MatchDecision.Kind#WAIT waits} for it, at
 *       most {@link MatchTimingRules#JUDGE_WAIT} after the AC was judged. Past that, the hanging submission
 *       is ignored. SYSTEM_ERROR is neither an AC nor a loss.</li>
 *   <li><b>Forfeit (GĐ-01).</b> A player whose {@link ForfeitDeadline} (3 minutes without heartbeat, or 30s
 *       out of the tab) passed before the end of the match loses ({@code FORFEIT_A}/{@code FORFEIT_B}). If
 *       both did, the one whose deadline came first loses; exactly the same instant is a draw.</li>
 *   <li><b>Time over.</b> Nobody got ACCEPTED → draw ({@code TIME_EXPIRED}), after waiting (at most
 *       {@link MatchTimingRules#JUDGE_WAIT} past the end) for submissions made before the end that are
 *       still being judged.</li>
 * </ol>
 */
public final class MatchArbiter {

    private static final Comparator<MatchSubmissionRecord> SUBMISSION_ORDER =
            Comparator.comparing(MatchSubmissionRecord::submittedAt).thenComparingLong(MatchSubmissionRecord::id);

    private MatchArbiter() {
    }

    /**
     * @param submissions submissions of this match (any order; foreign or late ones are ignored)
     * @param deadlineA   forfeit deadline of player A, or {@code null} if none applies
     * @param deadlineB   forfeit deadline of player B, or {@code null} if none applies
     */
    public static MatchDecision decide(
            Match match,
            List<MatchSubmissionRecord> submissions,
            ForfeitDeadline deadlineA,
            ForfeitDeadline deadlineB,
            Instant now
    ) {
        if (match.getStatus() != MatchStatus.IN_PROGRESS || match.serverEndTime() == null) {
            throw new IllegalArgumentException("Only a started IN_PROGRESS match can be decided");
        }
        Instant end = match.serverEndTime();
        List<MatchSubmissionRecord> counted = submissions.stream()
                .filter(submission -> match.involves(submission.userId()))
                .filter(submission -> submission.submittedAt().isBefore(end))
                .sorted(SUBMISSION_ORDER)
                .toList();

        Optional<MatchDecision> byAccepted = decideByAccepted(match, counted, now);
        if (byAccepted.isPresent()) {
            return byAccepted.get();
        }
        Optional<MatchDecision> byForfeit = decideByForfeit(deadlineA, deadlineB, end, now);
        if (byForfeit.isPresent()) {
            return byForfeit.get();
        }
        if (!now.isBefore(end)) {
            boolean stillJudging = counted.stream().anyMatch(MatchSubmissionRecord::isPending);
            if (stillJudging && now.isBefore(end.plus(MatchTimingRules.JUDGE_WAIT))) {
                return MatchDecision.waitForJudge();
            }
            return MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED);
        }
        return MatchDecision.keepPlaying();
    }

    private static Optional<MatchDecision> decideByAccepted(
            Match match,
            List<MatchSubmissionRecord> counted,
            Instant now
    ) {
        Optional<MatchSubmissionRecord> firstAccepted = counted.stream()
                .filter(MatchSubmissionRecord::isAccepted)
                .findFirst();
        if (firstAccepted.isEmpty()) {
            return Optional.empty();
        }
        MatchSubmissionRecord accepted = firstAccepted.get();
        boolean opponentMayStillBeFirst = counted.stream()
                .anyMatch(other -> other.userId() != accepted.userId()
                        && other.isPending()
                        && other.submittedBefore(accepted));
        Instant decidedAt = accepted.judgedAt() != null ? accepted.judgedAt() : now;
        if (opponentMayStillBeFirst && now.isBefore(decidedAt.plus(MatchTimingRules.JUDGE_WAIT))) {
            return Optional.of(MatchDecision.waitForJudge());
        }
        return Optional.of(MatchDecision.finish(
                MatchOutcome.winOf(match, accepted.userId()), MatchFinishReason.ACCEPTED_FIRST));
    }

    /**
     * Forfeit rule (GĐ-01) on its own, shared with the turn-based referee (Task #27): a player whose deadline
     * passed before {@code end} loses; both → the earlier deadline loses, the same instant is a draw
     * ({@code BOTH_DISCONNECTED}).
     *
     * @param end deadlines at or after this instant do not count (pass {@link Instant#MAX} for "no end")
     */
    public static Optional<MatchDecision> decideByForfeit(
            ForfeitDeadline deadlineA,
            ForfeitDeadline deadlineB,
            Instant end,
            Instant now
    ) {
        boolean aOut = forfeits(deadlineA, end, now);
        boolean bOut = forfeits(deadlineB, end, now);
        if (aOut && bOut) {
            int order = deadlineA.at().compareTo(deadlineB.at());
            if (order == 0) {
                return Optional.of(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.BOTH_DISCONNECTED));
            }
            return Optional.of(order < 0
                    ? MatchDecision.finish(MatchOutcome.FORFEIT_A, deadlineA.reason())
                    : MatchDecision.finish(MatchOutcome.FORFEIT_B, deadlineB.reason()));
        }
        if (aOut) {
            return Optional.of(MatchDecision.finish(MatchOutcome.FORFEIT_A, deadlineA.reason()));
        }
        if (bOut) {
            return Optional.of(MatchDecision.finish(MatchOutcome.FORFEIT_B, deadlineB.reason()));
        }
        return Optional.empty();
    }

    /** A deadline that falls at or after the end of the match is covered by the time-over rule instead. */
    private static boolean forfeits(ForfeitDeadline deadline, Instant end, Instant now) {
        return deadline != null && deadline.isPassed(now) && deadline.at().isBefore(end);
    }
}
