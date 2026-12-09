package com.codearena.modules.user;

import com.codearena.common.api.ApiException;
import com.codearena.modules.user.dto.PublicUserProfileResponse;
import com.codearena.modules.user.dto.RecentMatchSummary;
import com.codearena.modules.user.dto.UpdateProfileRequest;
import com.codearena.modules.user.dto.UpdateUserStatusRequest;
import com.codearena.modules.user.dto.UserProfileResponse;
import com.codearena.modules.user.dto.UserStatusResponse;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Business logic for user profile queries/updates and admin account lock administration.
 */
@Service
public class UserService {

    private final UserRepository userRepository;
    private final UserRecentMatchQuery userRecentMatchQuery;

    public UserService(UserRepository userRepository, UserRecentMatchQuery userRecentMatchQuery) {
        this.userRepository = userRepository;
        this.userRecentMatchQuery = userRecentMatchQuery;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getMe(Long userId) {
        return UserProfileResponse.from(findUserOrThrow(userId));
    }

    @Transactional
    public UserProfileResponse updateMe(Long userId, UpdateProfileRequest request) {
        User user = findUserOrThrow(userId);

        if (request.displayName() != null) {
            String trimmedDisplayName = request.displayName().trim();
            if (trimmedDisplayName.isEmpty() || trimmedDisplayName.length() > 100) {
                throw ApiException.badRequest("Display name must be between 1 and 100 characters");
            }
            user.setDisplayName(trimmedDisplayName);
        }

        if (request.avatarUrl() != null) {
            String trimmedAvatarUrl = request.avatarUrl().trim();
            if (trimmedAvatarUrl.length() > 500) {
                throw ApiException.badRequest("Avatar URL must be at most 500 characters");
            }
            user.setAvatarUrl(trimmedAvatarUrl.isEmpty() ? null : trimmedAvatarUrl);
        }

        User saved = userRepository.saveAndFlush(user);
        return UserProfileResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PublicUserProfileResponse getPublicProfile(Long userId) {
        User user = findUserOrThrow(userId);
        List<RecentMatchSummary> recentMatches = userRecentMatchQuery.findRecentMatches(userId);
        return PublicUserProfileResponse.from(user, recentMatches);
    }

    @Transactional
    public UserStatusResponse updateUserStatus(Long targetUserId, UpdateUserStatusRequest request) {
        User user = findUserOrThrow(targetUserId);
        boolean shouldLock = Boolean.TRUE.equals(request.isLocked());
        user.setLocked(shouldLock);

        if (shouldLock) {
            String reason = request.lockedReason() == null ? null : request.lockedReason().trim();
            user.setLockedReason(reason == null || reason.isEmpty() ? null : reason);
        } else {
            user.setLockedReason(null);
        }

        User saved = userRepository.saveAndFlush(user);
        return UserStatusResponse.from(saved);
    }

    private User findUserOrThrow(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User not found"));
    }
}
