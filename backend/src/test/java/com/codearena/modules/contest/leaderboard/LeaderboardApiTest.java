package com.codearena.modules.contest.leaderboard;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads.ContestLeaderboardUpdated;
import com.codearena.modules.user.UserRole;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.MessagingException;
import org.springframework.messaging.simp.SimpMessageSendingOperations;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Integration tests for {@code GET /api/leaderboard}, {@code GET /api/contests/{id}/leaderboard},
 * and {@link ContestLeaderboardPort} against real Flyway schema + seed data (H2 PostgreSQL mode).
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:codearena_leaderboard_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate",
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false",
        "app.room.scheduler.enabled=false",
        // Its contests are in the past: the status sweep would close them and push to the mocked broker.
        "app.contest.scheduler.enabled=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LeaderboardApiTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ContestLeaderboardPort contestLeaderboardPort;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @MockitoBean
    private SimpMessageSendingOperations messaging;

    private final List<Long> createdContestIds = new ArrayList<>();

    @BeforeEach
    void resetMocks() {
        Mockito.reset(messaging);
    }

    @AfterEach
    void cleanupTestRows() {
        for (Long contestId : createdContestIds) {
            jdbc.update("DELETE FROM contest_participants WHERE contest_id = ?", contestId);
            jdbc.update("DELETE FROM contests WHERE id = ?", contestId);
        }
        createdContestIds.clear();
        jdbc.update("DELETE FROM users WHERE username LIKE 'lb_test_%'");
    }

    @Test
    void rejectsUnauthenticatedAndInvalidQueryParameters() throws Exception {
        mvc.perform(get("/api/leaderboard"))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/contests/1/leaderboard"))
                .andExpect(status().isUnauthorized());

        mvc.perform(get("/api/leaderboard").param("page", "-1").with(asCoder(1L)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/leaderboard").param("size", "0").with(asCoder(1L)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/leaderboard").param("size", "abc").with(asCoder(1L)))
                .andExpect(status().isBadRequest());

        mvc.perform(get("/api/contests/not-a-number/leaderboard").with(asCoder(1L)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/contests/1/leaderboard").param("page", "-1").with(asCoder(1L)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/contests/1/leaderboard").param("size", "0").with(asCoder(1L)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void returnsGlobalLeaderboardWithOnlyActiveCodersAndRespectsPaging() throws Exception {
        // Seed contains 3 active CODERs (pro_coder 1850, coder_b 1240, coder_a 1200);
        // setter_1, organizer_1, admin_1, and locked_user must be excluded.
        mvc.perform(get("/api/leaderboard").with(asCoder(1L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(50))
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.content[0].rank").value(1))
                .andExpect(jsonPath("$.content[0].username").value("pro_coder"))
                .andExpect(jsonPath("$.content[0].displayName").value("Pro Coder"))
                .andExpect(jsonPath("$.content[0].eloRating").value(1850))
                .andExpect(jsonPath("$.content[0].rankTitle").value("Expert"))
                .andExpect(jsonPath("$.content[0].winsCount").value(45))
                .andExpect(jsonPath("$.content[0].lossesCount").value(10))
                .andExpect(jsonPath("$.content[0].drawsCount").value(5))
                .andExpect(jsonPath("$.content[1].rank").value(2))
                .andExpect(jsonPath("$.content[1].username").value("coder_b"))
                .andExpect(jsonPath("$.content[2].rank").value(3))
                .andExpect(jsonPath("$.content[2].username").value("coder_a"));

        // Add 2 extra active CODERs and 1 locked CODER to verify pagination and locked exclusion
        insertUserWithElo("lb_test_g1", "LB Global 1", "CODER", 1500, false);
        insertUserWithElo("lb_test_g2", "LB Global 2", "CODER", 1400, false);
        insertUserWithElo("lb_test_locked", "LB Locked", "CODER", 2100, true);

        mvc.perform(get("/api/leaderboard").param("page", "1").param("size", "2").with(asCoder(1L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.totalElements").value(5))
                .andExpect(jsonPath("$.totalPages").value(3))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].rank").value(3))
                .andExpect(jsonPath("$.content[0].username").value("lb_test_g2"))
                .andExpect(jsonPath("$.content[1].rank").value(4))
                .andExpect(jsonPath("$.content[1].username").value("coder_b"));

        mvc.perform(get("/api/leaderboard").param("size", "500").with(asCoder(1L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(100));

        mvc.perform(get("/api/leaderboard").param("page", "20").param("size", "5").with(asCoder(1L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0))
                .andExpect(jsonPath("$.totalElements").value(5))
                .andExpect(jsonPath("$.totalPages").value(1));
    }

    @Test
    void returns404ForMissingContestAndEmptyPageWhenNoParticipantsExist() throws Exception {
        mvc.perform(get("/api/contests/999999/leaderboard").with(asCoder(1L)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Contest not found"));

        long contestId = insertContest("lb-empty-contest");
        mvc.perform(get("/api/contests/{id}/leaderboard", contestId).with(asCoder(1L)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0))
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(50))
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.totalPages").value(0));
    }

    @Test
    @SuppressWarnings("unchecked")
    void returnsContestLeaderboardOrderedByScoreAndPenaltyAndBroadcastsAfterCommit() throws Exception {
        long contestId = insertContest("lb-ranked-contest");
        List<Long> userIds = new ArrayList<>();
        for (int i = 1; i <= 12; i++) {
            userIds.add(insertUserWithElo("lb_test_u" + i, "LB User " + i, "CODER", 1200, false));
        }

        Instant t1 = Instant.parse("2026-12-10T10:10:00Z");
        Instant t2 = Instant.parse("2026-12-10T10:15:00Z");

        insertParticipant(contestId, userIds.get(0), 300, 30, 3, t1);
        insertParticipant(contestId, userIds.get(1), 200, 20, 2, t2);
        insertParticipant(contestId, userIds.get(2), 200, 45, 2, t1);
        insertParticipant(contestId, userIds.get(3), 100, 25, 1, t1);
        insertParticipant(contestId, userIds.get(4), 100, 25, 1, t2);
        for (int i = 5; i < 12; i++) {
            insertParticipant(contestId, userIds.get(i), 90 - i, 10 + i, 1, i == 11 ? null : t2);
        }

        mvc.perform(get("/api/contests/{id}/leaderboard", contestId).with(asCoder(userIds.get(0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(50))
                .andExpect(jsonPath("$.totalElements").value(12))
                .andExpect(jsonPath("$.totalPages").value(1))
                .andExpect(jsonPath("$.content[0].rank").value(1))
                .andExpect(jsonPath("$.content[0].username").value("lb_test_u1"))
                .andExpect(jsonPath("$.content[0].displayName").value("LB User 1"))
                .andExpect(jsonPath("$.content[0].totalScore").value(300))
                .andExpect(jsonPath("$.content[0].penaltyMinutes").value(30))
                .andExpect(jsonPath("$.content[0].solvedCount").value(3))
                .andExpect(jsonPath("$.content[0].lastAcceptedAt").isNotEmpty())
                .andExpect(jsonPath("$.content[1].username").value("lb_test_u2"))
                .andExpect(jsonPath("$.content[2].username").value("lb_test_u3"))
                .andExpect(jsonPath("$.content[3].username").value("lb_test_u4"))
                .andExpect(jsonPath("$.content[4].username").value("lb_test_u5"))
                .andExpect(jsonPath("$.content[11].rank").value(12))
                .andExpect(jsonPath("$.content[11].lastAcceptedAt").isEmpty());

        mvc.perform(get("/api/contests/{id}/leaderboard", contestId)
                        .param("page", "2").param("size", "5").with(asCoder(userIds.get(0))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].rank").value(11))
                .andExpect(jsonPath("$.content[1].rank").value(12));

        long climberId = userIds.get(11);
        assertThat(contestLeaderboardPort.findParticipantRank(contestId, 999_999L)).isEmpty();
        Integer previousRank = contestLeaderboardPort.findParticipantRank(contestId, climberId).orElseThrow();
        assertThat(previousRank).isEqualTo(12);

        // Rolled-back transaction must never trigger STOMP notification
        transactionTemplate.executeWithoutResult(status -> {
            contestLeaderboardPort.publishScoreUpdate(contestId, climberId, previousRank);
            status.setRollbackOnly();
        });
        verifyNoInteractions(messaging);

        // Committed update triggers AFTER_COMMIT query against latest DB state
        transactionTemplate.executeWithoutResult(status -> {
            jdbc.update(
                    "UPDATE contest_participants SET total_score = 400, penalty_minutes = 15, solved_count = 4, last_accepted_at = ? "
                            + "WHERE contest_id = ? AND user_id = ?",
                    Timestamp.from(t2), contestId, climberId
            );
            contestLeaderboardPort.publishScoreUpdate(contestId, climberId, previousRank);
        });

        ArgumentCaptor<ContestTopicPublisher.StompEnvelope<ContestLeaderboardUpdated>> envelopeCaptor =
                ArgumentCaptor.forClass(ContestTopicPublisher.StompEnvelope.class);
        verify(messaging).convertAndSend(eq("/topic/contest/" + contestId), envelopeCaptor.capture());

        ContestTopicPublisher.StompEnvelope<ContestLeaderboardUpdated> envelope = envelopeCaptor.getValue();
        assertThat(envelope.type()).isEqualTo(ContestTopicPayloads.CONTEST_LEADERBOARD_UPDATED);
        ContestLeaderboardUpdated delta = envelope.data();
        assertThat(delta.contestId()).isEqualTo(contestId);
        assertThat(delta.topN()).isEqualTo(10);
        assertThat(delta.totalParticipants()).isEqualTo(12);
        assertThat(delta.shouldRefetch()).isTrue();
        assertThat(delta.updatedEntry().userId()).isEqualTo(climberId);
        assertThat(delta.updatedEntry().rank()).isEqualTo(1);
        assertThat(delta.updatedEntry().previousRank()).isEqualTo(12);
        assertThat(delta.topEntries()).hasSize(10);
        assertThat(delta.topEntries().get(0).userId()).isEqualTo(climberId);

        // Broker failure after commit never rolls back the participant's new score
        doThrow(new MessagingException("broker down")).when(messaging).convertAndSend(anyString(), any(Object.class));
        transactionTemplate.executeWithoutResult(status -> {
            jdbc.update(
                    "UPDATE contest_participants SET total_score = 500 WHERE contest_id = ? AND user_id = ?",
                    contestId, climberId
            );
            contestLeaderboardPort.publishScoreUpdate(contestId, climberId, 1);
        });
        verify(messaging, times(2)).convertAndSend(eq("/topic/contest/" + contestId), any(Object.class));
        Integer storedScore = jdbc.queryForObject(
                "SELECT total_score FROM contest_participants WHERE contest_id = ? AND user_id = ?",
                Integer.class, contestId, climberId
        );
        assertThat(storedScore).isEqualTo(500);
    }

    private long insertUserWithElo(String username, String displayName, String role, int eloRating, boolean locked) {
        jdbc.update(
                "INSERT INTO users (username, email, password_hash, display_name, role, elo_rating, is_locked) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?)",
                username, username + "@codearena.dev", "$2a$10$hash", displayName, role, eloRating, locked
        );
        return jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
    }

    private long insertContest(String slug) {
        Long organizerId = jdbc.queryForObject("SELECT id FROM users WHERE username = 'organizer_1'", Long.class);
        jdbc.update(
                "INSERT INTO contests (slug, title, organizer_id, start_time, end_time, status) "
                        + "VALUES (?, ?, ?, TIMESTAMP WITH TIME ZONE '2026-12-10 10:00:00+00', "
                        + "TIMESTAMP WITH TIME ZONE '2026-12-10 12:00:00+00', 'ACTIVE')",
                slug, "Contest " + slug, organizerId
        );
        Long id = jdbc.queryForObject("SELECT id FROM contests WHERE slug = ?", Long.class, slug);
        createdContestIds.add(id);
        return id;
    }

    private void insertParticipant(long contestId, long userId, int totalScore, int penaltyMinutes,
                                   int solvedCount, Instant lastAcceptedAt) {
        jdbc.update(
                "INSERT INTO contest_participants (contest_id, user_id, total_score, penalty_minutes, solved_count, last_accepted_at) "
                        + "VALUES (?, ?, ?, ?, ?, ?)",
                contestId, userId, totalScore, penaltyMinutes, solvedCount,
                lastAcceptedAt == null ? null : Timestamp.from(lastAcceptedAt)
        );
    }

    private static RequestPostProcessor asCoder(long userId) {
        UserPrincipal principal = new UserPrincipal(userId, "user" + userId, UserRole.CODER);
        return SecurityMockMvcRequestPostProcessors.authentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }
}
