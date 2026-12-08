package com.codearena.modules.match.entity;

/**
 * Values of {@code matchmaking_queue.status} (CHECK constraint in V2).
 */
public enum QueueStatus {
    SEARCHING,
    MATCHED,
    CANCELLED,
    EXPIRED
}
