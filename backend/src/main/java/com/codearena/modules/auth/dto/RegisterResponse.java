package com.codearena.modules.auth.dto;

import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRole;
import java.time.Instant;

/**
 * Response payload for {@code POST /api/auth/register} (`201 Created`).
 */
public record RegisterResponse(
        Long id,
        String username,
        String email,
        String displayName,
        UserRole role,
        int eloRating,
        String rankTitle,
        Instant createdAt
) {
    public static RegisterResponse from(User user) {
        return new RegisterResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getDisplayName(),
                user.getRole(),
                user.getEloRating(),
                user.getRankTitle(),
                user.getCreatedAt()
        );
    }
}
