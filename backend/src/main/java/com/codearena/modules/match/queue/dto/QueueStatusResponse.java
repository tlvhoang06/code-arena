package com.codearena.modules.match.queue.dto;

import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.QueueStatus;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;

/**
 * Response of {@code GET /api/matches/queue/status} (api-contract 7.1.3). Null fields are omitted so
 * each of the four contract shapes (SEARCHING / MATCHED / EXPIRED / not in queue) is produced exactly.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record QueueStatusResponse(
        boolean inQueue,
        Long queueId,
        Integer eloRating,
        Integer currentTolerance,
        QueueStatus status,
        Instant joinedAt,
        Instant expiresAt,
        Long waitedSeconds,
        Long matchId,
        MatchStatus matchStatus,
        Instant readyDeadlineAt
) {

    public static QueueStatusResponse searching(
            Long queueId,
            Integer eloRating,
            int currentTolerance,
            Instant joinedAt,
            Instant expiresAt,
            long waitedSeconds
    ) {
        return new QueueStatusResponse(true, queueId, eloRating, currentTolerance, QueueStatus.SEARCHING,
                joinedAt, expiresAt, waitedSeconds, null, null, null);
    }

    public static QueueStatusResponse matched(Long matchId, MatchStatus matchStatus, Instant readyDeadlineAt) {
        return new QueueStatusResponse(false, null, null, null, QueueStatus.MATCHED,
                null, null, null, matchId, matchStatus, readyDeadlineAt);
    }

    public static QueueStatusResponse expired() {
        return new QueueStatusResponse(false, null, null, null, QueueStatus.EXPIRED,
                null, null, null, null, null, null);
    }

    public static QueueStatusResponse notInQueue() {
        return new QueueStatusResponse(false, null, null, null, null,
                null, null, null, null, null, null);
    }
}
