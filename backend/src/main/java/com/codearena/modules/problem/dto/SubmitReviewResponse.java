package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.Problem;
import com.codearena.modules.problem.ProblemStatus;
import java.time.Instant;

/**
 * Response payload for {@code POST /api/problems/{id}/submit-review}.
 */
public record SubmitReviewResponse(
        Long id,
        String slug,
        ProblemStatus status,
        Instant updatedAt
) {
    public static SubmitReviewResponse from(Problem problem) {
        return new SubmitReviewResponse(
                problem.getId(),
                problem.getSlug(),
                problem.getStatus(),
                problem.getUpdatedAt()
        );
    }
}
