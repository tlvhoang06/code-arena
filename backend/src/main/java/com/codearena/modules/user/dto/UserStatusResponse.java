package com.codearena.modules.user.dto;

import com.codearena.modules.user.User;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Instant;

/**
 * Response payload for {@code PATCH /api/admin/users/{id}/status}.
 */
public record UserStatusResponse(
        Long id,
        String username,
        @JsonProperty("isLocked")
        boolean isLocked,
        String lockedReason,
        Instant updatedAt
) {
    public static UserStatusResponse from(User user) {
        return new UserStatusResponse(
                user.getId(),
                user.getUsername(),
                user.isLocked(),
                user.getLockedReason(),
                user.getUpdatedAt()
        );
    }
}
