package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.engine.MatchDecision;
import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchTurnStatus;

import java.time.Instant;

/**
 * What {@link TurnReferee} concluded about a TURN_BASED match: like {@link MatchDecision}, plus how the current
 * turn closes ({@code closeAs} at {@code closedAt}) when it does. A {@link MatchDecision.Kind#NEXT_TURN} always
 * closes the turn; a {@link MatchDecision.Kind#FINISH} closes it too when there is one.
 */
record TurnDecision(
        MatchDecision.Kind kind,
        MatchTurnStatus closeAs,
        Instant closedAt,
        MatchOutcome outcome,
        MatchFinishReason reason
) {

    static TurnDecision keepPlaying() {
        return new TurnDecision(MatchDecision.Kind.CONTINUE, null, null, null, null);
    }

    static TurnDecision waitForJudge() {
        return new TurnDecision(MatchDecision.Kind.WAIT, null, null, null, null);
    }

    static TurnDecision nextTurn(MatchTurnStatus closeAs, Instant closedAt) {
        return new TurnDecision(MatchDecision.Kind.NEXT_TURN, closeAs, closedAt, null, null);
    }

    static TurnDecision finish(MatchTurnStatus closeAs, Instant closedAt, MatchOutcome outcome,
                               MatchFinishReason reason) {
        return new TurnDecision(MatchDecision.Kind.FINISH, closeAs, closedAt, outcome, reason);
    }

    boolean closesTurn() {
        return closeAs != null;
    }

    MatchDecision toMatchDecision() {
        return switch (kind) {
            case CONTINUE -> MatchDecision.keepPlaying();
            case WAIT -> MatchDecision.waitForJudge();
            case NEXT_TURN -> MatchDecision.nextTurn();
            case FINISH -> MatchDecision.finish(outcome, reason);
        };
    }
}
