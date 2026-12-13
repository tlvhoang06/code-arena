package com.codearena.modules.auth;

import com.codearena.common.api.ApiErrorWriter;
import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Validates Bearer JWTs, rejects revoked tokens via {@link TokenBlacklistService},
 * and enforces mid-session account lock checks against the database on every request.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtService jwtService;
    private final TokenBlacklistService tokenBlacklistService;
    private final UserRepository userRepository;
    private final ApiErrorWriter apiErrorWriter;

    public JwtAuthenticationFilter(
            JwtService jwtService,
            TokenBlacklistService tokenBlacklistService,
            UserRepository userRepository,
            ApiErrorWriter apiErrorWriter
    ) {
        this.jwtService = jwtService;
        this.tokenBlacklistService = tokenBlacklistService;
        this.userRepository = userRepository;
        this.apiErrorWriter = apiErrorWriter;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authHeader == null || !authHeader.startsWith(BEARER_PREFIX)) {
            filterChain.doFilter(request, response);
            return;
        }

        String token = authHeader.substring(BEARER_PREFIX.length()).trim();
        if (token.isEmpty()) {
            reject(request, response, HttpStatus.UNAUTHORIZED, "Missing Bearer token");
            return;
        }

        final JwtService.JwtClaims claims;
        try {
            claims = jwtService.parseAndValidate(token);
        } catch (JwtException | IllegalArgumentException ex) {
            reject(request, response, HttpStatus.UNAUTHORIZED, "Invalid or expired token");
            return;
        }

        if (tokenBlacklistService.isBlacklisted(claims.jti())) {
            reject(request, response, HttpStatus.UNAUTHORIZED, "Token has been revoked");
            return;
        }

        User user = userRepository.findById(claims.userId()).orElse(null);
        if (user == null) {
            reject(request, response, HttpStatus.UNAUTHORIZED, "User account not found");
            return;
        }

        if (user.isLocked()) {
            String message = formatLockedMessage(user.getLockedReason());
            reject(request, response, HttpStatus.FORBIDDEN, message);
            return;
        }

        UserPrincipal principal = new UserPrincipal(user.getId(), user.getUsername(), user.getRole());
        UsernamePasswordAuthenticationToken authentication =
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
        authentication.setDetails(claims);
        SecurityContextHolder.getContext().setAuthentication(authentication);

        filterChain.doFilter(request, response);
    }

    static String formatLockedMessage(String lockedReason) {
        if (lockedReason == null || lockedReason.isBlank()) {
            return "Account is locked";
        }
        return "Account is locked: " + lockedReason;
    }

    private void reject(
            HttpServletRequest request,
            HttpServletResponse response,
            HttpStatus status,
            String message
    ) throws IOException {
        SecurityContextHolder.clearContext();
        apiErrorWriter.write(response, status, message, request.getRequestURI());
    }
}
