package com.codearena.modules.contest.api.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

/** One entry of {@code problems[]} in {@code POST/PUT /api/contests}; {@code maxPoints} defaults to 100. */
public record ContestProblemRequest(
        @NotNull @Positive Long problemId,
        @NotBlank @Size(max = 10) String label,
        @NotNull @Min(1) Integer orderIndex,
        @Positive Integer maxPoints
) {
    public static final int DEFAULT_MAX_POINTS = 100;

    public int maxPointsOrDefault() {
        return maxPoints == null ? DEFAULT_MAX_POINTS : maxPoints;
    }
}
