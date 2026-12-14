package com.codearena.modules.match.engine;

import com.codearena.modules.match.entity.MatchOutcome;

/**
 * What {@link MatchArbiter} concluded about an IN_PROGRESS match at a given instant.
 *
 * <ul>
 *   <li>{@link Kind#CONTINUE}: nothing decides the match yet.</li>
 *   <li>{@link Kind#WAIT}: a result is about to be known but an earlier submission is still being judged
 *       (GĐ-02); decide again later (at the latest {@link MatchTimingRules#JUDGE_WAIT} after).</li>
 *   <li>{@link Kind#FINISH}: the match is over with {@code outcome} for {@code reason}.</li>
 * </ul>
 */
public record MatchDecision(Kind kind, MatchOutcome outcome, MatchFinishReason reason) {

    public enum Kind {
        CONTINUE,
        WAIT,
        FINISH
    }

    private static final MatchDecision CONTINUE = new MatchDecision(Kind.CONTINUE, null, null);
    private static final MatchDecision WAIT = new MatchDecision(Kind.WAIT, null, null);

    public static MatchDecision keepPlaying() {
        return CONTINUE;
    }

    public static MatchDecision waitForJudge() {
        return WAIT;
    }

    public static MatchDecision finish(MatchOutcome outcome, MatchFinishReason reason) {
        return new MatchDecision(Kind.FINISH, outcome, reason);
    }

    public boolean isFinish() {
        return kind == Kind.FINISH;
    }
}
