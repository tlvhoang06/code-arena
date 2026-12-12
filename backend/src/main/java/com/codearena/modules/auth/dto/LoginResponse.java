package com.codearena.modules.auth.dto;

import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRole;

/**
 * Response payload for {@code POST /api/auth/login} (`200 OK`).
 */
public record LoginResponse(
        String accessToken,
        String tokenType,
        UserSummary user
) {
    public record UserSummary(
            Long id,
            String username,
            String displayName,
            UserRole role,
            int eloRating,
            String rankTitle
    ) {
        public static UserSummary from(User user) {
            return new UserSummary(
                    user.getId(),
                    user.getUsername(),
                    user.getDisplayName(),
                    user.getRole(),
                    user.getEloRating(),
                    user.getRankTitle()
            );
        }
    }
}
