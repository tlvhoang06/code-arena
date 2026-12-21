package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.ProblemStatus;
import jakarta.validation.constraints.NotNull;

/**
 * Admin moderation transition payload for {@code PATCH /api/admin/problems/{id}/status}.
 */
public record UpdateProblemStatusRequest(
        @NotNull(message = "status is required")
        ProblemStatus status
) {
}
