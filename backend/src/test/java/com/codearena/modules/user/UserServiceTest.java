package com.codearena.modules.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.codearena.common.api.ApiException;
import com.codearena.modules.user.dto.PublicUserProfileResponse;
import com.codearena.modules.user.dto.RecentMatchSummary;
import com.codearena.modules.user.dto.UpdateProfileRequest;
import com.codearena.modules.user.dto.UpdateUserStatusRequest;
import com.codearena.modules.user.dto.UserProfileResponse;
import com.codearena.modules.user.dto.UserStatusResponse;
import java.lang.reflect.Field;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private UserRecentMatchQuery userRecentMatchQuery;

    private UserService userService;

    @BeforeEach
    void setUp() {
        userService = new UserService(userRepository, userRecentMatchQuery);
    }

    @Test
    void updateMeUpdatesNonNullFieldsAndClearsBlankAvatarUrl() {
        User user = createUser(1L, "coder_a", "Old Name", "https://cdn.example/old.png", false, null);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserProfileResponse updatedNameOnly = userService.updateMe(
                1L,
                new UpdateProfileRequest("  New Name  ", null)
        );
        assertThat(updatedNameOnly.displayName()).isEqualTo("New Name");
        assertThat(updatedNameOnly.avatarUrl()).isEqualTo("https://cdn.example/old.png");

        UserProfileResponse clearedAvatar = userService.updateMe(
                1L,
                new UpdateProfileRequest(null, "   ")
        );
        assertThat(clearedAvatar.displayName()).isEqualTo("New Name");
        assertThat(clearedAvatar.avatarUrl()).isNull();
    }

    @Test
    void updateMeRejectsBlankDisplayNameWith400() {
        User user = createUser(1L, "coder_a", "Old Name", null, false, null);
        when(userRepository.findById(1L)).thenReturn(Optional.of(user));

        assertThatThrownBy(() -> userService.updateMe(1L, new UpdateProfileRequest("   ", null)))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void getPublicProfileReturns404WhenMissingAndRecentMatchesWhenPresent() {
        when(userRepository.findById(99L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> userService.getPublicProfile(99L))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(HttpStatus.NOT_FOUND));

        User user = createUser(2L, "coder_b", "Coder B", null, false, null);
        List<RecentMatchSummary> matches = List.of(new RecentMatchSummary(
                42L,
                "SOLO_RANKED",
                1L,
                "Coder A",
                "PLAYER_A_WIN",
                "LOSS",
                -13,
                Instant.parse("2026-11-29T14:30:00Z")
        ));
        when(userRepository.findById(2L)).thenReturn(Optional.of(user));
        when(userRecentMatchQuery.findRecentMatches(2L)).thenReturn(matches);

        PublicUserProfileResponse profile = userService.getPublicProfile(2L);
        assertThat(profile.id()).isEqualTo(2L);
        assertThat(profile.recentMatches()).hasSize(1);
        assertThat(profile.recentMatches().get(0).result()).isEqualTo("LOSS");
    }

    @Test
    void updateUserStatusLocksAndUnlocksWithReasonCleanup() {
        User user = createUser(5L, "bad_user", "Bad User", null, false, null);
        when(userRepository.findById(5L)).thenReturn(Optional.of(user));
        when(userRepository.saveAndFlush(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        UserStatusResponse locked = userService.updateUserStatus(
                5L,
                new UpdateUserStatusRequest(true, "  Spamming  ")
        );
        assertThat(locked.isLocked()).isTrue();
        assertThat(locked.lockedReason()).isEqualTo("Spamming");

        UserStatusResponse unlocked = userService.updateUserStatus(
                5L,
                new UpdateUserStatusRequest(false, "Ignored when unlocking")
        );
        assertThat(unlocked.isLocked()).isFalse();
        assertThat(unlocked.lockedReason()).isNull();
    }

    @Test
    void recentMatchHelpersResolvePerspectiveResultAndEloDelta() {
        assertThat(UserRecentMatchQuery.resolveResult(true, "PLAYER_A_WIN")).isEqualTo("WIN");
        assertThat(UserRecentMatchQuery.resolveResult(false, "PLAYER_A_WIN")).isEqualTo("LOSS");
        assertThat(UserRecentMatchQuery.resolveResult(true, "FORFEIT_B")).isEqualTo("WIN");
        assertThat(UserRecentMatchQuery.resolveResult(false, "FORFEIT_B")).isEqualTo("LOSS");
        assertThat(UserRecentMatchQuery.resolveResult(true, "DRAW")).isEqualTo("DRAW");
        assertThat(UserRecentMatchQuery.resolveResult(false, "DRAW")).isEqualTo("DRAW");

        assertThat(UserRecentMatchQuery.resolveEloDelta(true, 1200, 1187)).isEqualTo(-13);
        assertThat(UserRecentMatchQuery.resolveEloDelta(false, 1200, 1200)).isNull();
        assertThat(UserRecentMatchQuery.resolveEloDelta(true, 1200, null)).isNull();
    }

    private static User createUser(
            Long id,
            String username,
            String displayName,
            String avatarUrl,
            boolean locked,
            String lockedReason
    ) {
        User user = new User();
        user.setUsername(username);
        user.setEmail(username + "@example.com");
        user.setPasswordHash("$2a$10$hash");
        user.setDisplayName(displayName);
        user.setAvatarUrl(avatarUrl);
        user.setRole(UserRole.CODER);
        user.setLocked(locked);
        user.setLockedReason(lockedReason);
        try {
            Field idField = User.class.getDeclaredField("id");
            idField.setAccessible(true);
            idField.set(user, id);
        } catch (ReflectiveOperationException ex) {
            throw new IllegalStateException(ex);
        }
        return user;
    }
}
