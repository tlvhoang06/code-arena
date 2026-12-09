package com.codearena.modules.user.dto;

import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRole;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Instant;

/**
 * Authenticated user's full account profile returned by {@code GET /api/users/me}
 * and {@code PATCH /api/users/me}.
 */
public record UserProfileResponse(
        Long id,
        String username,
        String email,
        String displayName,
        String avatarUrl,
        UserRole role,
        int eloRating,
        String rankTitle,
        int winsCount,
        int lossesCount,
        int drawsCount,
        @JsonProperty("isLocked")
        boolean isLocked,
        String lockedReason,
        Instant createdAt,
        Instant updatedAt
) {
    public static UserProfileResponse from(User user) {
        return new UserProfileResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getDisplayName(),
                user.getAvatarUrl(),
                user.getRole(),
                user.getEloRating(),
                user.getRankTitle(),
                user.getWinsCount(),
                user.getLossesCount(),
                user.getDrawsCount(),
                user.isLocked(),
                user.getLockedReason(),
                user.getCreatedAt(),
                user.getUpdatedAt()
        );
    }
}
