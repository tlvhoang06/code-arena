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
        String editorial,
        @JsonInclude(JsonInclude.Include.NON_NULL)
        Long testCaseCount,
        @JsonInclude(JsonInclude.Include.NON_NULL)
        Integer maxOrderIndex,
        @JsonInclude(JsonInclude.Include.NON_NULL)
        List<SampleTestCaseResponse> sampleTestCases
) {
    public static ProblemDetailResponse withSamples(Problem problem, List<SampleTestCaseResponse> sampleTestCases) {
        return from(problem, null, null, null, sampleTestCases);
    }

    public static ProblemDetailResponse withAuthorDetails(
            Problem problem,
            List<SampleTestCaseResponse> sampleTestCases,
            Long testCaseCount,
            Integer maxOrderIndex
    ) {
        return from(problem, problem.getEditorial(), testCaseCount, maxOrderIndex, sampleTestCases);
    }

    public static ProblemDetailResponse withoutSamples(Problem problem) {
        return from(problem, null, null, null, null);
    }

    public static ProblemDetailResponse withoutSamplesForAuthor(Problem problem) {
        return from(problem, problem.getEditorial(), null, null, null);
    }

    private static ProblemDetailResponse from(
            Problem problem,
            String editorial,
            Long testCaseCount,
            Integer maxOrderIndex,
            List<SampleTestCaseResponse> sampleTestCases
    ) {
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
                editorial,
                testCaseCount,
                maxOrderIndex,
                sampleTestCases
        );
    }
}
