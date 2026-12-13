package com.codearena.modules.match.queue.event;

/**
 * Published when a SEARCHING entry reaches its 3-minute limit; delivered to STOMP only after commit.
 */
public record QueueExpiredEvent(Long queueId, Long userId) {
}
