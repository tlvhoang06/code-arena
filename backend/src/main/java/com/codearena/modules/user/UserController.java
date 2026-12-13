package com.codearena.modules.user;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.user.dto.PublicUserProfileResponse;
import com.codearena.modules.user.dto.UpdateProfileRequest;
import com.codearena.modules.user.dto.UserProfileResponse;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated user profile endpoints ({@code /api/users/*}).
 */
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public UserProfileResponse getMe(@AuthenticationPrincipal UserPrincipal principal) {
        return userService.getMe(principal.userId());
    }

    @PatchMapping("/me")
    public UserProfileResponse updateMe(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request
    ) {
        return userService.updateMe(principal.userId(), request);
    }

    @GetMapping("/{id}/profile")
    public PublicUserProfileResponse getPublicProfile(@PathVariable Long id) {
        return userService.getPublicProfile(id);
    }
}
