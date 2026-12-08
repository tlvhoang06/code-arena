package com.codearena.modules.user.dto;

import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRole;
import java.time.Instant;
import java.util.List;

/**
 * Public user profile returned by {@code GET /api/users/{id}/profile}.
 */
public record PublicUserProfileResponse(
        Long id,
        String username,
        String displayName,
        String avatarUrl,
        UserRole role,
        int eloRating,
        String rankTitle,
        int winsCount,
        int lossesCount,
        int drawsCount,
        Instant createdAt,
        List<RecentMatchSummary> recentMatches
) {
    public static PublicUserProfileResponse from(User user, List<RecentMatchSummary> recentMatches) {
        return new PublicUserProfileResponse(
                user.getId(),
                user.getUsername(),
                user.getDisplayName(),
                user.getAvatarUrl(),
                user.getRole(),
                user.getEloRating(),
                user.getRankTitle(),
                user.getWinsCount(),
                user.getLossesCount(),
                user.getDrawsCount(),
                user.getCreatedAt(),
                recentMatches
        );
    }
}
