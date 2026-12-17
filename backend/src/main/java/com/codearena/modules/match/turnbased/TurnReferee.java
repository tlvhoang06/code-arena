package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.engine.ForfeitDeadline;
import com.codearena.modules.match.engine.MatchArbiter;
import com.codearena.modules.match.engine.MatchDecision;
import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.engine.MatchTimingRules;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

/**
 * Pure (side-effect free) rules of an IN_PROGRESS TURN_BASED match (FR-11, GĐ-04, api-contract 7.4). Like
 * {@link MatchArbiter}, it only reads what is stored ({@code match_turns}, the submissions) or passed in, so the
 * same inputs always give the same decision, also after a backend restart.
 *
 * <p>Both players work on the same problem and take turns; only the player of the ACTIVE turn may submit, once
 * per turn. The <i>decisive</i> submission of a turn is its earliest one that is not a SYSTEM_ERROR (a judge
 * failure is neither an AC nor a loss: the player may submit again within the turn). Rules, in this order:
 * <ol>
 *   <li><b>ACCEPTED.</b> The decisive submission is ACCEPTED → its player wins ({@code ACCEPTED_FIRST}), even if
 *       the verdict came in after the deadline (the submission was made in time).</li>
 *   <li><b>Forfeit (GĐ-01).</b> Disconnect / tab-leave deadlines, exactly as in a 1vs1 match
 *       ({@link MatchArbiter#decideByForfeit}); a turn-based match has no fixed end.</li>
 *   <li><b>Verdict.</b> The decisive submission was judged (not ACCEPTED) → the turn closes as SUBMITTED now.</li>
 *   <li><b>Deadline.</b> When the turn is over: a decisive submission still QUEUED/RUNNING is waited for at most
 *       {@link MatchTimingRules#JUDGE_WAIT} (go-judge timeout) past the deadline, then the turn closes as
 *       SUBMITTED (a late verdict is ignored). A turn with submissions that all ended in SYSTEM_ERROR also closes
 *       as SUBMITTED: the player did act. A turn without any submission closes as SKIPPED at its deadline.</li>
 * </ol>
 * After a turn closes:
 * <ul>
 *   <li>its player now has {@link TurnBasedRules#SKIPS_TO_FORFEIT} own turns SKIPPED in a row → they lose
 *       ({@code FORFEIT_A}/{@code FORFEIT_B}, {@code CONSECUTIVE_SKIPS});</li>
 *   <li>it was SKIPPED and the opponent's latest turn was SKIPPED too (both skipped, one turn each) → draw
 *       ({@code BOTH_SKIPPED});</li>
 *   <li>it was turn {@link TurnBasedRules#MAX_TURNS} → draw ({@code TIME_EXPIRED});</li>
 *   <li>otherwise the opponent's turn starts ({@link MatchDecision.Kind#NEXT_TURN}).</li>
 * </ul>
 * Because turns alternate and "both skipped" ends the match at once, a player can only reach two skips in a row
 * when the opponent submitted in between.
 */
final class TurnReferee {

    private static final Comparator<MatchSubmissionRecord> SUBMISSION_ORDER =
            Comparator.comparing(MatchSubmissionRecord::submittedAt).thenComparingLong(MatchSubmissionRecord::id);

    private TurnReferee() {
    }

    /**
     * @param submissions submissions of this match (any order; those outside the current turn are ignored)
     * @param deadlineA   forfeit deadline of player A, or {@code null} if none applies
     * @param deadlineB   forfeit deadline of player B, or {@code null} if none applies
     */
    static TurnDecision decide(
            Match match,
            TurnHistory history,
            List<MatchSubmissionRecord> submissions,
            ForfeitDeadline deadlineA,
            ForfeitDeadline deadlineB,
            Instant now
    ) {
        if (match.getStatus() != MatchStatus.IN_PROGRESS || !match.isTurnBased()) {
            throw new IllegalArgumentException("Only an IN_PROGRESS TURN_BASED match can be decided by turns");
        }
        Optional<MatchTurn> current = history.active();
        if (current.isEmpty()) {
            return TurnDecision.keepPlaying();
        }
        MatchTurn turn = current.get();
        List<MatchSubmissionRecord> inTurn = submissionsOf(turn, submissions);
        Optional<MatchSubmissionRecord> decisive = inTurn.stream()
                .filter(submission -> submission.state() != MatchSubmissionRecord.JudgeState.SYSTEM_ERROR)
                .findFirst();

        if (decisive.isPresent() && decisive.get().isAccepted()) {
            return TurnDecision.finish(MatchTurnStatus.SUBMITTED, now,
                    MatchOutcome.winOf(match, turn.getPlayerId()), MatchFinishReason.ACCEPTED_FIRST);
        }
        Optional<MatchDecision> forfeit = MatchArbiter.decideByForfeit(deadlineA, deadlineB, Instant.MAX, now);
        if (forfeit.isPresent()) {
            MatchTurnStatus closeAs = inTurn.isEmpty() ? MatchTurnStatus.SKIPPED : MatchTurnStatus.SUBMITTED;
            return TurnDecision.finish(closeAs, now, forfeit.get().outcome(), forfeit.get().reason());
        }
        boolean judging = decisive.isPresent() && decisive.get().isPending();
        if (decisive.isPresent() && !judging) {
            return afterClose(match, history, turn, MatchTurnStatus.SUBMITTED, now);
        }
        if (now.isBefore(turn.getDeadlineAt())) {
            return judging ? TurnDecision.waitForJudge() : TurnDecision.keepPlaying();
        }
        if (judging && now.isBefore(turn.getDeadlineAt().plus(MatchTimingRules.JUDGE_WAIT))) {
            return TurnDecision.waitForJudge();
        }
        if (!inTurn.isEmpty()) {
            return afterClose(match, history, turn, MatchTurnStatus.SUBMITTED, now);
        }
        return afterClose(match, history, turn, MatchTurnStatus.SKIPPED, turn.getDeadlineAt());
    }

    /** Submissions of the turn's player made within the turn, in submission order. */
    static List<MatchSubmissionRecord> submissionsOf(MatchTurn turn, List<MatchSubmissionRecord> submissions) {
        return submissions.stream()
                .filter(submission -> submission.userId() == turn.getPlayerId())
                .filter(submission -> turn.covers(submission.submittedAt()))
                .sorted(SUBMISSION_ORDER)
                .toList();
    }

    /** The current turn closes as {@code closeAs}: end of the match, or the opponent's turn. */
    private static TurnDecision afterClose(Match match, TurnHistory history, MatchTurn turn,
                                           MatchTurnStatus closeAs, Instant closedAt) {
        long player = turn.getPlayerId();
        if (closeAs == MatchTurnStatus.SKIPPED) {
            // The active turn is not counted by the history yet: + 1 for the one closing now.
            if (history.consecutiveSkips(player) + 1 >= TurnBasedRules.SKIPS_TO_FORFEIT) {
                return TurnDecision.finish(closeAs, closedAt, MatchOutcome.forfeitOf(match, player),
                        MatchFinishReason.CONSECUTIVE_SKIPS);
            }
            if (history.consecutiveSkips(match.opponentOf(player)) >= 1) {
                return TurnDecision.finish(closeAs, closedAt, MatchOutcome.DRAW, MatchFinishReason.BOTH_SKIPPED);
            }
        }
        if (turn.getTurnNumber() >= TurnBasedRules.MAX_TURNS) {
            return TurnDecision.finish(closeAs, closedAt, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED);
        }
        return TurnDecision.nextTurn(closeAs, closedAt);
    }
}
