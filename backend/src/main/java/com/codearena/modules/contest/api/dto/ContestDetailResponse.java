package com.codearena.modules.contest.api.dto;

import com.codearena.modules.contest.domain.Contest;
import com.codearena.modules.contest.domain.ContestStatus;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;
import java.util.List;

/**
 * {@code GET /api/contests/{id}} and the result of create/update (api-contract §8.2–8.4). {@code problems} is
 * an empty array whenever the caller may not see them yet, never {@code null}.
 */
public record ContestDetailResponse(
        Long id,
        String slug,
        String title,
        String description,
        Long organizerId,
        Instant startTime,
        Instant endTime,
        ContestStatus status,
        Instant createdAt,
        Instant updatedAt,
        List<ContestProblemResponse> problems,
        long participantCount,
        @JsonProperty("isRegistered") boolean isRegistered
) {
    public static ContestDetailResponse of(Contest contest, Instant now, List<ContestProblemResponse> problems,
                                           long participantCount, boolean registered) {
        return new ContestDetailResponse(
                contest.getId(),
                contest.getSlug(),
                contest.getTitle(),
                contest.getDescription(),
                contest.getOrganizerId(),
                contest.getStartTime(),
                contest.getEndTime(),
                contest.statusAt(now),
                contest.getCreatedAt(),
                contest.getUpdatedAt(),
                problems,
                participantCount,
                registered
        );
    }
}
