package com.codearena.modules.auth;

import com.codearena.common.api.ApiException;
import com.codearena.modules.auth.dto.LoginRequest;
import com.codearena.modules.auth.dto.LoginResponse;
import com.codearena.modules.auth.dto.LogoutResponse;
import com.codearena.modules.auth.dto.RegisterRequest;
import com.codearena.modules.auth.dto.RegisterResponse;
import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRepository;
import com.codearena.modules.user.UserRole;
import java.util.Locale;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handles registration, credential verification + JWT issuance, and token revocation on logout.
 */
@Service
public class AuthService {

    private static final int INITIAL_ELO_RATING = 1200;
    private static final String INITIAL_RANK_TITLE = "Newbie";
    private static final String TOKEN_TYPE_BEARER = "Bearer";

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final TokenBlacklistService tokenBlacklistService;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            TokenBlacklistService tokenBlacklistService
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.tokenBlacklistService = tokenBlacklistService;
    }

    @Transactional
    public RegisterResponse register(RegisterRequest request) {
        String username = request.username().trim();
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        String displayName = request.displayName().trim();

        if (username.length() < 3) {
            throw ApiException.badRequest("Username must be between 3 and 50 characters");
        }
        if (displayName.isEmpty()) {
            throw ApiException.badRequest("Display name is required");
        }
        if (userRepository.existsByUsername(username)) {
            throw ApiException.conflict("Username already exists");
        }
        if (userRepository.existsByEmail(email)) {
            throw ApiException.conflict("Email already exists");
        }

        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setDisplayName(displayName);
        user.setRole(UserRole.CODER);
        user.setEloRating(INITIAL_ELO_RATING);
        user.setRankTitle(INITIAL_RANK_TITLE);

        try {
            User saved = userRepository.saveAndFlush(user);
            return RegisterResponse.from(saved);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("Username or email already exists");
        }
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String username = request.username().trim();
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> ApiException.unauthorized("Invalid username or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("Invalid username or password");
        }

        if (user.isLocked()) {
            throw ApiException.forbidden(JwtAuthenticationFilter.formatLockedMessage(user.getLockedReason()));
        }

        String accessToken = jwtService.generateToken(user);
        return new LoginResponse(accessToken, TOKEN_TYPE_BEARER, LoginResponse.UserSummary.from(user));
    }

    public LogoutResponse logout(Authentication authentication) {
        if (authentication == null
                || !(authentication.getDetails() instanceof JwtService.JwtClaims claims)) {
            throw ApiException.unauthorized("Authentication required");
        }
        tokenBlacklistService.blacklist(claims.jti(), claims.expiresAt());
        return new LogoutResponse("Logged out successfully");
    }
}
