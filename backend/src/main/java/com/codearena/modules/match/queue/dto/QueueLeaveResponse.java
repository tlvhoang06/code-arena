package com.codearena.modules.match.queue.dto;

/**
 * Response of {@code DELETE /api/matches/queue/leave} (api-contract 7.1.2).
 */
public record QueueLeaveResponse(String message, Long userId) {

    public static QueueLeaveResponse of(Long userId) {
        return new QueueLeaveResponse("Left matchmaking queue", userId);
    }
}
