package com.codearena.modules.match.engine;

import com.codearena.modules.match.entity.MatchOutcome;

/**
 * What {@link MatchArbiter} concluded about an IN_PROGRESS match at a given instant.
 *
 * <ul>
 *   <li>{@link Kind#CONTINUE}: nothing decides the match yet.</li>
 *   <li>{@link Kind#WAIT}: a result is about to be known but an earlier submission is still being judged
 *       (GĐ-02); decide again later (at the latest {@link MatchTimingRules#JUDGE_WAIT} after).</li>
 *   <li>{@link Kind#NEXT_TURN}: TURN_BASED only (Task #27): the current turn is over and the next one starts;
 *       the match goes on.</li>
 *   <li>{@link Kind#FINISH}: the match is over with {@code outcome} for {@code reason}.</li>
 * </ul>
 */
public record MatchDecision(Kind kind, MatchOutcome outcome, MatchFinishReason reason) {

    public enum Kind {
        CONTINUE,
        WAIT,
        NEXT_TURN,
        FINISH
    }

    private static final MatchDecision CONTINUE = new MatchDecision(Kind.CONTINUE, null, null);
    private static final MatchDecision WAIT = new MatchDecision(Kind.WAIT, null, null);
    private static final MatchDecision NEXT_TURN = new MatchDecision(Kind.NEXT_TURN, null, null);

    public static MatchDecision keepPlaying() {
        return CONTINUE;
    }

    public static MatchDecision waitForJudge() {
        return WAIT;
    }

    public static MatchDecision nextTurn() {
        return NEXT_TURN;
    }

    public static MatchDecision finish(MatchOutcome outcome, MatchFinishReason reason) {
        return new MatchDecision(Kind.FINISH, outcome, reason);
    }

    public boolean isFinish() {
        return kind == Kind.FINISH;
    }

    /** The match row must be written (finish or turn change): worth taking its lock. */
    public boolean changesMatch() {
        return kind == Kind.FINISH || kind == Kind.NEXT_TURN;
    }
}
