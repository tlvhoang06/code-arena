package com.codearena.integration;

import com.codearena.modules.auth.JwtProperties;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** JWT life cycle on PostgreSQL: register, login, protected calls, logout, lock (api-contract §1.2, §3, §4.4). */
class AuthJwtPostgresTest extends PostgresIntegrationTest {

    @Autowired
    private JwtProperties jwtProperties;

    @Test
    void registersACoderAndStoresOnlyABcryptHash() throws Exception {
        String username = unique("reg");
        send(post("/api/auth/register"), registration(username, username + "@it.codearena.dev"), null)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value(username))
                .andExpect(jsonPath("$.role").value("CODER"))
                .andExpect(jsonPath("$.eloRating").value(1200))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        String hash = jdbc.queryForObject("SELECT password_hash FROM users WHERE username = ?", String.class, username);
        assertThat(hash).startsWith("$2").isNotEqualTo(TEST_PASSWORD);

        // UNIQUE (username) and UNIQUE (email) of PostgreSQL surface as 409.
        send(post("/api/auth/register"), registration(username, unique("other") + "@it.codearena.dev"), null)
                .andExpect(status().isConflict());
        send(post("/api/auth/register"), registration(unique("other"), username + "@it.codearena.dev"), null)
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsWeakOrIncompleteRegistrations() throws Exception {
        Map<String, Object> noDigit = registration(unique("weak"), unique("weak") + "@it.codearena.dev");
        noDigit.put("password", "onlyletters");
        send(post("/api/auth/register"), noDigit, null).andExpect(status().isBadRequest());

        Map<String, Object> tooShort = registration(unique("weak"), unique("weak") + "@it.codearena.dev");
        tooShort.put("password", "abc1");
        send(post("/api/auth/register"), tooShort, null).andExpect(status().isBadRequest());

        Map<String, Object> badEmail = registration(unique("weak"), "not-an-email");
        send(post("/api/auth/register"), badEmail, null).andExpect(status().isBadRequest());
    }

    @Test
    void logsInAndUsesTheTokenOnProtectedEndpoints() throws Exception {
        TestUser user = newUser("CODER");

        send(post("/api/auth/login"), Map.of("username", user.username(), "password", TEST_PASSWORD), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.id").value(user.id()))
                .andExpect(jsonPath("$.user.role").value("CODER"));
        send(get("/api/users/me"), null, user.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(user.username()));

        send(post("/api/auth/login"), Map.of("username", user.username(), "password", "WrongPass123"), null)
                .andExpect(status().isUnauthorized());
        send(post("/api/auth/login"), Map.of("username", unique("nobody"), "password", TEST_PASSWORD), null)
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsMissingMalformedForgedAndExpiredTokens() throws Exception {
        TestUser user = newUser("CODER");

        send(get("/api/users/me"), null, null)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.path").value("/api/users/me"));
        send(get("/api/users/me"), null, "not.a.jwt").andExpect(status().isUnauthorized());
        send(get("/api/users/me"), null, token(user.id(), "CODER", "another-secret-key-that-is-long-enough-256bit",
                Instant.now(), Duration.ofHours(1))).andExpect(status().isUnauthorized());
        send(get("/api/users/me"), null, token(user.id(), "CODER", jwtProperties.getSecret(),
                Instant.now().minus(Duration.ofHours(2)), Duration.ofHours(1))).andExpect(status().isUnauthorized());
        // Right key, but the user is gone.
        send(get("/api/users/me"), null, token(999_999_999L, "CODER", jwtProperties.getSecret(),
                Instant.now(), Duration.ofHours(1))).andExpect(status().isUnauthorized());
    }

    @Test
    void logoutRevokesThatTokenOnly() throws Exception {
        TestUser user = newUser("CODER");
        String secondSession = login(user.username(), TEST_PASSWORD);

        send(post("/api/auth/logout"), null, user.token()).andExpect(status().isOk());

        send(get("/api/users/me"), null, user.token()).andExpect(status().isUnauthorized());
        send(post("/api/auth/logout"), null, user.token()).andExpect(status().isUnauthorized());
        send(get("/api/users/me"), null, secondSession).andExpect(status().isOk());
    }

    @Test
    void lockingAnAccountBlocksItsExistingTokenAndItsLogin() throws Exception {
        TestUser admin = seedUser("admin_1");
        TestUser user = newUser("CODER");

        send(patch("/api/admin/users/" + user.id() + "/status"),
                Map.of("isLocked", true, "lockedReason", "Gian lan"), admin.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isLocked").value(true));
        assertThat(jdbc.queryForObject("SELECT is_locked FROM users WHERE id = ?", Boolean.class, user.id())).isTrue();

        // The 24h token issued before the lock stops working at once (api-contract §1.2).
        send(get("/api/users/me"), null, user.token())
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Account is locked: Gian lan"));
        send(post("/api/auth/login"), Map.of("username", user.username(), "password", TEST_PASSWORD), null)
                .andExpect(status().isForbidden());

        send(patch("/api/admin/users/" + user.id() + "/status"), Map.of("isLocked", false), admin.token())
                .andExpect(status().isOk());
        send(get("/api/users/me"), null, login(user.username(), TEST_PASSWORD)).andExpect(status().isOk());
    }

    /** A token as {@code JwtService} makes it, but with any key and times. */
    private static String token(long userId, String role, String secret, Instant issuedAt, Duration ttl) {
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claim("role", role)
                .id(UUID.randomUUID().toString())
                .issuedAt(Date.from(issuedAt))
                .expiration(Date.from(issuedAt.plus(ttl)))
                .signWith(Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8)))
                .compact();
    }

    static String forgedToken(long userId, String role, String secret) {
        return token(userId, role, secret, Instant.now(), Duration.ofHours(1));
    }

    private static Map<String, Object> registration(String username, String email) {
        Map<String, Object> body = new HashMap<>();
        body.put("username", username);
        body.put("email", email);
        body.put("password", TEST_PASSWORD);
        body.put("displayName", "IT " + username);
        return body;
    }
}
