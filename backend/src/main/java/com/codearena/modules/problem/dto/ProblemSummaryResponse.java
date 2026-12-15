package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.Problem;
import com.codearena.modules.problem.ProblemDifficulty;
import com.codearena.modules.problem.ProblemStatus;
import java.time.Instant;

/**
 * Public problem summary returned in paginated {@code GET /api/problems} responses.
 */
public record ProblemSummaryResponse(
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
        Instant createdAt
) {
    public static ProblemSummaryResponse from(Problem problem) {
        return new ProblemSummaryResponse(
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
                problem.getCreatedAt()
        );
    }
}
