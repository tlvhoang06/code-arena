package com.codearena.modules.contest.api.dto;

import com.codearena.modules.contest.domain.Contest;
import com.codearena.modules.contest.domain.ContestStatus;

import java.time.Instant;

/** One row of {@code GET /api/contests} (api-contract §8.1). */
public record ContestSummaryResponse(
        Long id,
        String slug,
        String title,
        String description,
        Long organizerId,
        Instant startTime,
        Instant endTime,
        ContestStatus status,
        Instant createdAt
) {
    public static ContestSummaryResponse of(Contest contest, Instant now) {
        return new ContestSummaryResponse(
                contest.getId(),
                contest.getSlug(),
                contest.getTitle(),
                contest.getDescription(),
                contest.getOrganizerId(),
                contest.getStartTime(),
                contest.getEndTime(),
                contest.statusAt(now),
                contest.getCreatedAt()
        );
    }
}
