package com.codearena.modules.match.engine.port;

import java.time.Instant;

/**
 * What the match engine needs to know about one submission of a match: who, when it was submitted, where
 * it is in the judging pipeline and whether it was accepted. Never the source code (Q-NFR-04).
 *
 * @param judgedAt when the verdict was stored; {@code null} while QUEUED/RUNNING
 */
public record MatchSubmissionRecord(
        long id,
        long matchId,
        long userId,
        Instant submittedAt,
        JudgeState state,
        boolean accepted,
        Instant judgedAt
) {

    /** {@code submissions.status}, as seen by the match module. */
    public enum JudgeState {
        QUEUED,
        RUNNING,
        COMPLETED,
        SYSTEM_ERROR
    }

    /** Still waiting for a verdict (QUEUED or RUNNING). */
    public boolean isPending() {
        return state == JudgeState.QUEUED || state == JudgeState.RUNNING;
    }

    /** Judged and ACCEPTED. A SYSTEM_ERROR is never an AC (nor a loss): the player may submit again. */
    public boolean isAccepted() {
        return state == JudgeState.COMPLETED && accepted;
    }

    /** Submission order inside a match: {@code submitted_at}, then id (insertion order) on a tie. */
    public boolean submittedBefore(MatchSubmissionRecord other) {
        int byTime = submittedAt.compareTo(other.submittedAt);
        return byTime < 0 || (byTime == 0 && id < other.id);
    }
}
