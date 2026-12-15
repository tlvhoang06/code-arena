package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.Problem;
import com.codearena.modules.problem.ProblemDifficulty;
import com.codearena.modules.problem.ProblemStatus;
import java.time.Instant;

/**
 * Admin moderation queue item returned by {@code GET /api/admin/problems}.
 */
public record AdminProblemResponse(
        Long id,
        String slug,
        String title,
        ProblemDifficulty difficulty,
        int eloDifficulty,
        ProblemStatus status,
        Long authorId,
        String authorDisplayName,
        long testCaseCount,
        Instant createdAt,
        Instant updatedAt
) {
    public static AdminProblemResponse from(Problem problem, String authorDisplayName, long testCaseCount) {
        return new AdminProblemResponse(
                problem.getId(),
                problem.getSlug(),
                problem.getTitle(),
                problem.getDifficulty(),
                problem.getEloDifficulty(),
                problem.getStatus(),
                problem.getAuthorId(),
                authorDisplayName,
                testCaseCount,
                problem.getCreatedAt(),
                problem.getUpdatedAt()
        );
    }
}
