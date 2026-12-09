package com.codearena.modules.user;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Timestamp;
import java.time.Instant;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:codearena_user_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class UserControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("DELETE FROM elo_history");
        jdbcTemplate.update("DELETE FROM match_turns");
        jdbcTemplate.update("DELETE FROM matches");
        jdbcTemplate.update("DELETE FROM users WHERE username LIKE 'utest_%'");
    }

    @Test
    void unauthenticatedRequestsReturn401() throws Exception {
        mockMvc.perform(get("/api/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(patch("/api/users/me")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"Test\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/users/1/profile"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(patch("/api/admin/users/1/status")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isLocked\":true}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void getAndPatchMeReturnFullProfileAndValidateInputs() throws Exception {
        saveUser("utest_me", "utest_me@example.com", "Me User", UserRole.CODER, 1350, "Apprentice");
        String token = loginAndGetToken("utest_me", "CodeArena123");

        mockMvc.perform(get("/api/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("utest_me"))
                .andExpect(jsonPath("$.email").value("utest_me@example.com"))
                .andExpect(jsonPath("$.displayName").value("Me User"))
                .andExpect(jsonPath("$.role").value("CODER"))
                .andExpect(jsonPath("$.eloRating").value(1350))
                .andExpect(jsonPath("$.rankTitle").value("Apprentice"))
                .andExpect(jsonPath("$.winsCount").value(0))
                .andExpect(jsonPath("$.lossesCount").value(0))
                .andExpect(jsonPath("$.drawsCount").value(0))
                .andExpect(jsonPath("$.isLocked").value(false))
                .andExpect(jsonPath("$.lockedReason").value(nullValue()));

        mockMvc.perform(patch("/api/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Coder Alpha",
                                  "avatarUrl": "https://cdn.codearena.dev/avatars/new.png"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Coder Alpha"))
                .andExpect(jsonPath("$.avatarUrl").value("https://cdn.codearena.dev/avatars/new.png"));

        mockMvc.perform(patch("/api/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\": \"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        String overLimitAvatar = "https://cdn.codearena.dev/" + "a".repeat(500);
        mockMvc.perform(patch("/api/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"avatarUrl\": \"" + overLimitAvatar + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void getPublicProfileReturnsRecentMatchesFromOwnerPerspectiveAnd404WhenMissing() throws Exception {
        User p1 = saveUser("utest_p1", "utest_p1@example.com", "Player One", UserRole.CODER, 1213, "Newbie");
        User p2 = saveUser("utest_p2", "utest_p2@example.com", "Player Two", UserRole.CODER, 1187, "Newbie");
        String token = loginAndGetToken("utest_p1", "CodeArena123");

        mockMvc.perform(get("/api/users/999999/profile")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        insertMatch("SOLO_RANKED", true, "FINISHED", p1.getId(), p2.getId(),
                1200, 1213, 1200, 1187, "PLAYER_A_WIN", Instant.parse("2026-12-01T10:00:00Z"));
        insertMatch("PRIVATE_ROOM", false, "FINISHED", p2.getId(), p1.getId(),
                1187, 1187, 1213, 1213, "FORFEIT_A", Instant.parse("2026-12-02T10:00:00Z"));
        insertMatch("SOLO_RANKED", true, "CANCELLED", p1.getId(), p2.getId(),
                1213, null, 1187, null, "CANCELLED", Instant.parse("2026-12-03T10:00:00Z"));

        mockMvc.perform(get("/api/users/{id}/profile", p2.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(p2.getId()))
                .andExpect(jsonPath("$.username").value("utest_p2"))
                .andExpect(jsonPath("$.recentMatches", hasSize(2)))
                .andExpect(jsonPath("$.recentMatches[0].mode").value("PRIVATE_ROOM"))
                .andExpect(jsonPath("$.recentMatches[0].opponentId").value(p1.getId()))
                .andExpect(jsonPath("$.recentMatches[0].opponentDisplayName").value("Player One"))
                .andExpect(jsonPath("$.recentMatches[0].outcome").value("FORFEIT_A"))
                .andExpect(jsonPath("$.recentMatches[0].result").value("LOSS"))
                .andExpect(jsonPath("$.recentMatches[0].eloDelta").value(nullValue()))
                .andExpect(jsonPath("$.recentMatches[1].mode").value("SOLO_RANKED"))
                .andExpect(jsonPath("$.recentMatches[1].outcome").value("PLAYER_A_WIN"))
                .andExpect(jsonPath("$.recentMatches[1].result").value("LOSS"))
                .andExpect(jsonPath("$.recentMatches[1].eloDelta").value(-13));

        mockMvc.perform(get("/api/users/{id}/profile", p1.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recentMatches", hasSize(2)))
                .andExpect(jsonPath("$.recentMatches[0].result").value("WIN"))
                .andExpect(jsonPath("$.recentMatches[0].eloDelta").value(nullValue()))
                .andExpect(jsonPath("$.recentMatches[1].result").value("WIN"))
                .andExpect(jsonPath("$.recentMatches[1].eloDelta").value(13));
    }

    @Test
    void adminLocksAndUnlocksUserEnforcing403OnNonAdminAndRevokingLiveAccess() throws Exception {
        User badUser = saveUser("utest_bad", "utest_bad@example.com", "Bad User", UserRole.CODER, 1200, "Newbie");
        saveUser("utest_admin", "utest_admin@example.com", "Admin User", UserRole.ADMIN, 1200, "Newbie");

        String userToken = loginAndGetToken("utest_bad", "CodeArena123");
        String adminToken = loginAndGetToken("utest_admin", "CodeArena123");

        mockMvc.perform(patch("/api/admin/users/{id}/status", badUser.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isLocked\": true, \"lockedReason\": \"Self\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(patch("/api/admin/users/999999/status")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isLocked\": true, \"lockedReason\": \"Missing\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));

        mockMvc.perform(patch("/api/admin/users/{id}/status", badUser.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "isLocked": true,
                                  "lockedReason": "Vi phạm quy tắc cộng đồng"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(badUser.getId()))
                .andExpect(jsonPath("$.username").value("utest_bad"))
                .andExpect(jsonPath("$.isLocked").value(true))
                .andExpect(jsonPath("$.lockedReason").value("Vi phạm quy tắc cộng đồng"));

        mockMvc.perform(get("/api/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + userToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.message").value("Account is locked: Vi phạm quy tắc cộng đồng"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"utest_bad\",\"password\":\"CodeArena123\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value("Account is locked: Vi phạm quy tắc cộng đồng"));

        mockMvc.perform(patch("/api/admin/users/{id}/status", badUser.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isLocked\": false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isLocked").value(false))
                .andExpect(jsonPath("$.lockedReason").value(nullValue()));

        String restoredToken = loginAndGetToken("utest_bad", "CodeArena123");
        mockMvc.perform(get("/api/users/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + restoredToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isLocked").value(false));
    }

    private User saveUser(
            String username,
            String email,
            String displayName,
            UserRole role,
            int eloRating,
            String rankTitle
    ) {
        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode("CodeArena123"));
        user.setDisplayName(displayName);
        user.setRole(role);
        user.setEloRating(eloRating);
        user.setRankTitle(rankTitle);
        return userRepository.saveAndFlush(user);
    }

    private void insertMatch(
            String mode,
            boolean isRanked,
            String status,
            Long playerAId,
            Long playerBId,
            int playerAEloBefore,
            Integer playerAEloAfter,
            int playerBEloBefore,
            Integer playerBEloAfter,
            String outcome,
            Instant endedAt
    ) {
        jdbcTemplate.update(
                """
                INSERT INTO matches (
                    mode, is_ranked, status, player_a_id, player_b_id,
                    player_a_elo_before, player_a_elo_after,
                    player_b_elo_before, player_b_elo_after,
                    outcome, ended_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                mode,
                isRanked,
                status,
                playerAId,
                playerBId,
                playerAEloBefore,
                playerAEloAfter,
                playerBEloBefore,
                playerBEloAfter,
                outcome,
                Timestamp.from(endedAt)
        );
    }

    private String loginAndGetToken(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "%s",
                                  "password": "%s"
                                }
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }
}
