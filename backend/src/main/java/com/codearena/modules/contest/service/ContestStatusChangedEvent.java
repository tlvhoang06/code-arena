package com.codearena.modules.contest.service;

import com.codearena.modules.contest.domain.ContestStatus;

import java.time.Instant;

/** Published inside the transaction that moved the status; pushed to STOMP after it commits. */
public record ContestStatusChangedEvent(
        long contestId,
        ContestStatus previousStatus,
        ContestStatus newStatus,
        Instant startTime,
        Instant endTime
) {
}
