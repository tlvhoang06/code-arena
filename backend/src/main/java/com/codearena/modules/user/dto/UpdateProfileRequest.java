package com.codearena.modules.user.dto;

import jakarta.validation.constraints.Size;

/**
 * Partial profile update payload for {@code PATCH /api/users/me}.
 */
public record UpdateProfileRequest(
        @Size(max = 100, message = "Display name must be at most 100 characters")
        String displayName,

        @Size(max = 500, message = "Avatar URL must be at most 500 characters")
        String avatarUrl
) {
}
