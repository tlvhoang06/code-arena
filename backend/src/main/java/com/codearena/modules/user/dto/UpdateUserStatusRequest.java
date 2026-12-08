package com.codearena.modules.user.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Request payload for {@code PATCH /api/admin/users/{id}/status}.
 */
public record UpdateUserStatusRequest(
        @NotNull(message = "isLocked is required")
        @JsonProperty("isLocked")
        Boolean isLocked,

        @Size(max = 255, message = "Locked reason must be at most 255 characters")
        String lockedReason
) {
}
