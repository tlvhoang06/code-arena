package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.Problem;
import com.codearena.modules.problem.ProblemDifficulty;
import com.codearena.modules.problem.ProblemStatus;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;

/**
 * Full problem detail payload returned by {@code GET /api/problems/{id}},
 * {@code POST /api/problems}, and {@code PUT /api/problems/{id}}.
 */
public record ProblemDetailResponse(
        Long id,
        String slug,
        String title,
        String description,
        String inputFormat,
        String outputFormat,
        String constraintsText,
        String sampleInput,
        String sampleOutput,
        ProblemDifficulty difficulty,
        int eloDifficulty,
        String tags,
        int timeLimitMs,
        int memoryLimitMb,
        ProblemStatus status,
        Long authorId,
        Long approvedBy,
        Instant approvedAt,
        Instant createdAt,
        Instant updatedAt,
        @JsonInclude(JsonInclude.Include.NON_NULL)
        List<SampleTestCaseResponse> sampleTestCases
) {
    public static ProblemDetailResponse withSamples(Problem problem, List<SampleTestCaseResponse> sampleTestCases) {
        return from(problem, sampleTestCases);
    }

    public static ProblemDetailResponse withoutSamples(Problem problem) {
        return from(problem, null);
    }

    private static ProblemDetailResponse from(Problem problem, List<SampleTestCaseResponse> sampleTestCases) {
        return new ProblemDetailResponse(
                problem.getId(),
                problem.getSlug(),
                problem.getTitle(),
                problem.getDescription(),
                problem.getInputFormat(),
                problem.getOutputFormat(),
                problem.getConstraintsText(),
                problem.getSampleInput(),
                problem.getSampleOutput(),
                problem.getDifficulty(),
                problem.getEloDifficulty(),
                problem.getTags(),
                problem.getTimeLimitMs(),
                problem.getMemoryLimitMb(),
                problem.getStatus(),
                problem.getAuthorId(),
                problem.getApprovedBy(),
                problem.getApprovedAt(),
                problem.getCreatedAt(),
                problem.getUpdatedAt(),
                sampleTestCases
        );
    }
}
