package com.codearena.modules.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRole;
import io.jsonwebtoken.JwtException;
import java.lang.reflect.Field;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;

class JwtServiceTest {

    private static final String TEST_SECRET =
            "test_jwt_secret_key_must_be_at_least_256_bits_long_for_hs256";

    @Test
    void generateAndParseTokenIncludesExpectedClaims() {
        Instant now = Instant.parse("2026-12-05T12:00:00Z");
        Clock fixedClock = Clock.fixed(now, ZoneOffset.UTC);
        JwtProperties properties = new JwtProperties();
        properties.setSecret(TEST_SECRET);
        properties.setExpirationMs(86_400_000L);

        JwtService jwtService = new JwtService(properties, fixedClock);
        User user = createUser(42L, UserRole.SETTER);

        String token = jwtService.generateToken(user);
        JwtService.JwtClaims claims = jwtService.parseAndValidate(token);

        assertThat(claims.userId()).isEqualTo(42L);
        assertThat(claims.role()).isEqualTo(UserRole.SETTER);
        assertThat(claims.jti()).isNotBlank();
        assertThat(claims.issuedAt()).isEqualTo(now);
        assertThat(claims.expiresAt()).isEqualTo(now.plusMillis(86_400_000L));
    }

    @Test
    void parseRejectsTamperedAndExpiredTokens() {
        Instant t0 = Instant.parse("2026-12-05T12:00:00Z");
        AtomicReference<Instant> currentTime = new AtomicReference<>(t0);

        JwtProperties properties = new JwtProperties();
        properties.setSecret(TEST_SECRET);
        properties.setExpirationMs(1_000L);
        JwtService jwtService = new JwtService(properties, mutableClock(currentTime));

        String token = jwtService.generateToken(createUser(7L, UserRole.CODER));
        String tampered = token.substring(0, token.length() - 2) + "xx";

        assertThatThrownBy(() -> jwtService.parseAndValidate(tampered))
                .isInstanceOf(JwtException.class);

        currentTime.set(t0.plusSeconds(2));
        assertThatThrownBy(() -> jwtService.parseAndValidate(token))
                .isInstanceOf(JwtException.class);
    }

    @Test
    void blacklistTracksActiveRevocationsAndPurgesExpiredEntries() {
        Instant t0 = Instant.parse("2026-12-05T12:00:00Z");
        AtomicReference<Instant> currentTime = new AtomicReference<>(t0);

        TokenBlacklistService blacklist = new TokenBlacklistService(mutableClock(currentTime));
        blacklist.blacklist("jti-1", t0.plusSeconds(10));
        blacklist.blacklist("jti-2", t0.plusSeconds(60));

        assertThat(blacklist.isBlacklisted("jti-1")).isTrue();
        assertThat(blacklist.isBlacklisted("jti-2")).isTrue();
        assertThat(blacklist.size()).isEqualTo(2);

        currentTime.set(t0.plusSeconds(15));
        assertThat(blacklist.isBlacklisted("jti-1")).isFalse();
        assertThat(blacklist.isBlacklisted("jti-2")).isTrue();
        assertThat(blacklist.size()).isEqualTo(1);
    }

    private static Clock mutableClock(AtomicReference<Instant> currentTime) {
        return new Clock() {
            @Override
            public ZoneOffset getZone() {
                return ZoneOffset.UTC;
            }

            @Override
            public Clock withZone(java.time.ZoneId zone) {
                return this;
            }

            @Override
            public Instant instant() {
                return currentTime.get();
            }
        };
    }

    private static User createUser(Long id, UserRole role) {
        User user = new User();
        user.setRole(role);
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
