package com.codearena.modules.auth;

import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Issues and verifies HS256 JWT access tokens containing {@code sub}, {@code role},
 * {@code jti}, {@code iat}, and {@code exp} claims per {@code docs/api-contract.md}.
 */
@Service
public class JwtService {

    /**
     * Validated claims extracted from an incoming JWT.
     */
    public record JwtClaims(
            Long userId,
            UserRole role,
            String jti,
            Instant issuedAt,
            Instant expiresAt
    ) {
    }

    private final SecretKey signingKey;
    private final long expirationMs;
    private final Clock clock;

    @Autowired
    public JwtService(JwtProperties properties) {
        this(properties, Clock.systemUTC());
    }

    JwtService(JwtProperties properties, Clock clock) {
        if (properties.getSecret() == null || properties.getSecret().isBlank()) {
            throw new IllegalStateException("app.jwt.secret must be configured");
        }
        if (properties.getExpirationMs() <= 0) {
            throw new IllegalStateException("app.jwt.expiration-ms must be positive");
        }
        this.signingKey = Keys.hmacShaKeyFor(properties.getSecret().getBytes(StandardCharsets.UTF_8));
        this.expirationMs = properties.getExpirationMs();
        this.clock = clock;
    }

    public String generateToken(User user) {
        Instant now = clock.instant();
        Instant expiresAt = now.plusMillis(expirationMs);
        return Jwts.builder()
                .subject(String.valueOf(user.getId()))
                .claim("role", user.getRole().name())
                .id(UUID.randomUUID().toString())
                .issuedAt(Date.from(now))
                .expiration(Date.from(expiresAt))
                .signWith(signingKey)
                .compact();
    }

    public JwtClaims parseAndValidate(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(signingKey)
                .clock(() -> Date.from(clock.instant()))
                .build()
                .parseSignedClaims(token)
                .getPayload();

        String subject = claims.getSubject();
        String roleName = claims.get("role", String.class);
        String jti = claims.getId();
        Date issuedAt = claims.getIssuedAt();
        Date expiration = claims.getExpiration();

        if (subject == null || roleName == null || jti == null || jti.isBlank()
                || issuedAt == null || expiration == null) {
            throw new JwtException("Missing required JWT claims");
        }

        try {
            return new JwtClaims(
                    Long.parseLong(subject),
                    UserRole.valueOf(roleName),
                    jti,
                    issuedAt.toInstant(),
                    expiration.toInstant()
            );
        } catch (IllegalArgumentException ex) {
            throw new JwtException("Malformed JWT claim values", ex);
        }
    }
}
