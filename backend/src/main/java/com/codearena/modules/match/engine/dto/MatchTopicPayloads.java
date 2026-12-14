package com.codearena.modules.match.engine.dto;

import com.codearena.modules.match.engine.MatchCancelReason;
import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.engine.port.EloSettlementPort.EloSettlement;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;

import java.time.Instant;

/**
 * {@code data} payloads of the {@code /topic/match/{matchId}} events (api-contract 9.2). None of them ever
 * carries source code or a verdict of the opponent (Q-NFR-04).
 */
public final class MatchTopicPayloads {

    public static final String PLAYER_READY = "PLAYER_READY";
    public static final String MATCH_STARTED = "MATCH_STARTED";
    public static final String MATCH_CANCELLED = "MATCH_CANCELLED";
    public static final String MATCH_FINISHED = "MATCH_FINISHED";
    public static final String OPPONENT_SUBMITTED = "OPPONENT_SUBMITTED";
    public static final String OPPONENT_DISCONNECTED = "OPPONENT_DISCONNECTED";
    public static final String TAB_LEAVE_WARNING = "TAB_LEAVE_WARNING";

    private MatchTopicPayloads() {
    }

    public record PlayerReady(Long matchId, Long userId, boolean ready, boolean bothReady) {
    }

    public record MatchStarted(
            Long matchId,
            Long problemId,
            MatchMode mode,
            Instant serverStartTime,
            Instant serverEndTime,
            Integer durationSeconds
    ) {
    }

    public record MatchCancelled(Long matchId, MatchStatus status, MatchOutcome outcome, MatchCancelReason reason) {
    }

    /** {@code eloChanges} is {@code null} when no ELO was applied (unranked match). */
    public record MatchFinished(
            Long matchId,
            MatchStatus status,
            MatchOutcome outcome,
            Long winnerId,
            MatchFinishReason reason,
            EloSettlement eloChanges
    ) {
    }

    /** {@code opponentId} is the player who submitted; {@code submissionCount} counts their submissions. */
    public record OpponentSubmitted(Long matchId, Long opponentId, long submissionCount) {
    }

    public record OpponentDisconnected(Long matchId, Long disconnectedUserId, Instant disconnectedAt) {
    }

    public record TabLeaveWarning(Long matchId, Long userId, Instant warningDeadline) {
    }
}
