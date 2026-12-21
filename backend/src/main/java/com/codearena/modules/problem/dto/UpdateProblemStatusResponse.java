package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.Problem;
import com.codearena.modules.problem.ProblemStatus;
import java.time.Instant;

/**
 * Response payload for {@code PATCH /api/admin/problems/{id}/status}.
 */
public record UpdateProblemStatusResponse(
        Long id,
        String slug,
        ProblemStatus status,
        Long approvedBy,
        Instant approvedAt,
        Instant updatedAt
) {
    public static UpdateProblemStatusResponse from(Problem problem) {
        return new UpdateProblemStatusResponse(
                problem.getId(),
                problem.getSlug(),
                problem.getStatus(),
                problem.getApprovedBy(),
                problem.getApprovedAt(),
                problem.getUpdatedAt()
        );
    }
}
