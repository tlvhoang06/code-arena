package com.codearena.modules.match.queue.dto;

import com.codearena.modules.match.entity.QueueStatus;

/**
 * {@code data} of a {@code QUEUE_EXPIRED} message on {@code /user/queue/matchmaking} (api-contract 9.5).
 */
public record QueueExpiredPayload(Long queueId, QueueStatus status) {
}
