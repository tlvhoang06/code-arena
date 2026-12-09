package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.Problem;
import com.codearena.modules.problem.ProblemDifficulty;
import com.codearena.modules.problem.ProblemStatus;
import java.time.Instant;

/**
 * Author-facing problem summary returned by {@code GET /api/problems/mine}.
 */
public record SetterProblemResponse(
        Long id,
        String slug,
        String title,
        ProblemDifficulty difficulty,
        int eloDifficulty,
        String tags,
        int timeLimitMs,
        int memoryLimitMb,
        ProblemStatus status,
        Long authorId,
        long testCaseCount,
        Instant createdAt,
        Instant updatedAt
) {
    public static SetterProblemResponse from(Problem problem, long testCaseCount) {
        return new SetterProblemResponse(
                problem.getId(),
                problem.getSlug(),
                problem.getTitle(),
                problem.getDifficulty(),
                problem.getEloDifficulty(),
                problem.getTags(),
                problem.getTimeLimitMs(),
                problem.getMemoryLimitMb(),
                problem.getStatus(),
                problem.getAuthorId(),
                testCaseCount,
                problem.getCreatedAt(),
                problem.getUpdatedAt()
        );
    }
}
