package com.codearena.modules.problem.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * Single test case item in {@code POST /api/problems/{id}/testcases}.
 */
public record TestCaseInput(
        @NotNull(message = "orderIndex is required")
        @Min(value = 1, message = "orderIndex must be at least 1")
        Integer orderIndex,

        @NotNull(message = "inputData is required")
        String inputData,

        @NotNull(message = "expectedOutput is required")
        String expectedOutput,

        @JsonProperty("isSample")
        Boolean isSample,

        @Min(value = 0, message = "points must be at least 0")
        Integer points
) {
}
