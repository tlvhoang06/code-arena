package com.codearena.modules.contest.api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

/** Body of {@code POST /api/contests} and {@code PUT /api/contests/{id}} (api-contract §8.3–8.4). */
public record UpsertContestRequest(
        @NotBlank @Size(max = 120) String slug,
        @NotBlank @Size(max = 200) String title,
        String description,
        @NotNull Instant startTime,
        @NotNull Instant endTime,
        @Size(max = 26) List<@Valid @NotNull ContestProblemRequest> problems
) {
    /** A missing {@code problems} array means a contest without problems yet. */
    public List<ContestProblemRequest> problemsOrEmpty() {
        return problems == null ? List.of() : problems;
    }
}
