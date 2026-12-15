package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.ProblemDifficulty;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Create/update request payload for {@code POST /api/problems} and {@code PUT /api/problems/{id}}.
 */
public record UpsertProblemRequest(
        @NotBlank(message = "Slug is required")
        @Size(min = 1, max = 120, message = "Slug must be between 1 and 120 characters")
        String slug,

        @NotBlank(message = "Title is required")
        @Size(min = 1, max = 200, message = "Title must be between 1 and 200 characters")
        String title,

        @NotBlank(message = "Description is required")
        String description,

        String inputFormat,
        String outputFormat,
        String constraintsText,
        String sampleInput,
        String sampleOutput,
        String editorial,

        @NotNull(message = "Difficulty is required")
        ProblemDifficulty difficulty,

        @Min(value = 400, message = "ELO difficulty must be at least 400")
        @Max(value = 3500, message = "ELO difficulty must be at most 3500")
        Integer eloDifficulty,

        @Size(max = 255, message = "Tags must be at most 255 characters")
        String tags,

        @Min(value = 100, message = "Time limit must be at least 100 ms")
        @Max(value = 10000, message = "Time limit must be at most 10000 ms")
        Integer timeLimitMs,

        @Min(value = 16, message = "Memory limit must be at least 16 MB")
        @Max(value = 256, message = "Memory limit must be at most 256 MB")
        Integer memoryLimitMb
) {
}
