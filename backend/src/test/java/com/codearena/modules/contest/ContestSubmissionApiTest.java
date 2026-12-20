package com.codearena.modules.contest;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.submission.judge.GoJudgeClient;
import com.codearena.modules.submission.judge.GoJudgeCommand;
import com.codearena.modules.submission.judge.GoJudgeResult;
import com.codearena.modules.user.UserRole;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.simp.SimpMessageSendingOperations;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Submitting into a contest: who may submit when (api-contract §6.1, §8.5) and how verdicts become the
 * score of {@code contest_participants}. Only go-judge is faked.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:contest_submission;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate",
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false",
        "app.room.scheduler.enabled=false",
        "app.contest.scheduler.enabled=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ContestSubmissionApiTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private ObjectMapper json;
    @Autowired
    private ContestSubmissionGateway gateway;
    @MockitoBean
    private GoJudgeClient goJudge;
    @MockitoBean
    private SimpMessageSendingOperations messaging;

    private long organizer;
    private long coder;
    private long otherCoder;
    private long sumProblem;
    private long twoSumProblem;

    @BeforeEach
    void setUp() {
        organizer = id("SELECT id FROM users WHERE username = 'organizer_1'");
        coder = id("SELECT id FROM users WHERE username = 'coder_a'");
        otherCoder = id("SELECT id FROM users WHERE username = 'coder_b'");
        sumProblem = id("SELECT id FROM problems WHERE slug = 'sum-two-numbers'");
        twoSumProblem = id("SELECT id FROM problems WHERE slug = 'two-sum'");
        when(goJudge.run(any())).thenAnswer(call -> adder(call.getArgument(0)));
    }

    @AfterEach
    void cleanup() {
        jdbc.update("DELETE FROM submissions WHERE contest_id IN (SELECT id FROM contests WHERE slug LIKE 'cs-%')");
        jdbc.update("DELETE FROM contests WHERE slug LIKE 'cs-%'");
    }

    @Test
    void acceptsOnlyRegisteredUsersWhileTheContestRuns() throws Exception {
        long upcoming = contest("cs-upcoming", future(60), future(120));
        long active = contest("cs-active", past(10), future(60));
        long closed = contest("cs-closed", past(120), past(60));
        for (long contestId : new long[] {upcoming, active, closed}) {
            addProblem(contestId, sumProblem, "A", 100);
            register(contestId, coder);
        }

        submit(active, sumProblem, "ok", coder).andExpect(status().isAccepted())
                .andExpect(jsonPath("$.contestId").value(active));
        submit(upcoming, sumProblem, "ok", coder).andExpect(status().isBadRequest());
        submit(closed, sumProblem, "ok", coder).andExpect(status().isBadRequest());
        submit(active, sumProblem, "ok", otherCoder).andExpect(status().isForbidden());
        submit(active, twoSumProblem, "ok", coder).andExpect(status().isBadRequest());
        submit(999_999, sumProblem, "ok", coder).andExpect(status().isNotFound());

        // A contest that ended a moment ago is closed even if the sweep has not moved its status yet.
        jdbc.update("UPDATE contests SET end_time = ? WHERE id = ?", utc(past(0)), active);
        submit(active, sumProblem, "ok", coder).andExpect(status().isBadRequest());

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM submissions WHERE contest_id IN (?, ?, ?)",
                Integer.class, upcoming, active, closed)).isEqualTo(1);
    }

    @Test
    void scoresTheFirstAcceptWithPenaltyAndPushesTheLeaderboard() throws Exception {
        long contestId = contest("cs-score", past(30), future(60));
        addProblem(contestId, sumProblem, "A", 100);
        addProblem(contestId, twoSumProblem, "B", 200);
        register(contestId, coder);

        awaitStatus(idOf(submit(contestId, sumProblem, "wrong", coder)), "COMPLETED");
        assertThat(score(contestId, coder)).containsEntry("total_score", 0).containsEntry("solved_count", 0);

        awaitStatus(idOf(submit(contestId, sumProblem, "ok", coder)), "COMPLETED");
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() ->
                assertThat(score(contestId, coder)).containsEntry("total_score", 100).containsEntry("solved_count", 1));
        // 30 minutes after the start, plus 20 for the wrong answer before it.
        assertThat((Integer) score(contestId, coder).get("penalty_minutes")).isBetween(50, 51);

        // A second AC on a solved problem changes nothing.
        awaitStatus(idOf(submit(contestId, sumProblem, "ok", coder)), "COMPLETED");
        assertThat(score(contestId, coder)).containsEntry("total_score", 100).containsEntry("solved_count", 1);

        verify(messaging, atLeastOnce()).convertAndSend(eq("/topic/contest/" + contestId), any(Object.class));
    }

    @Test
    void neverScoresASubmissionMadeAfterTheEnd() {
        long contestId = contest("cs-locked", past(120), past(60));
        addProblem(contestId, sumProblem, "A", 100);
        register(contestId, coder);
        // Made in time but judged after the end: counts. Made after the end (e.g. forced into the table): never.
        insertJudged(contestId, coder, sumProblem, "WRONG_ANSWER", past(90));
        insertJudged(contestId, coder, twoSumProblem, "ACCEPTED", past(80));
        insertJudged(contestId, coder, sumProblem, "ACCEPTED", past(30));

        gateway.onSubmissionJudged(contestId, coder);

        assertThat(score(contestId, coder)).containsEntry("total_score", 0).containsEntry("solved_count", 0);

        insertJudged(contestId, coder, sumProblem, "ACCEPTED", past(70));
        gateway.onSubmissionJudged(contestId, coder);

        assertThat(score(contestId, coder))
                .containsEntry("total_score", 100)
                .containsEntry("solved_count", 1);
        // 50 minutes after the start, plus 20 for the wrong answer.
        assertThat((Integer) score(contestId, coder).get("penalty_minutes")).isBetween(69, 70);
    }

    @Test
    void ignoresVerdictsOfUsersWhoAreNotRegistered() {
        long contestId = contest("cs-unregistered", past(10), future(60));
        addProblem(contestId, sumProblem, "A", 100);

        gateway.onSubmissionJudged(contestId, otherCoder);
        gateway.onSubmissionJudged(999_999, otherCoder);

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM contest_participants WHERE contest_id = ?",
                Integer.class, contestId)).isZero();
    }

    /**
     * Pretends to be go-judge: a correct A+B unless the source says "wrong". The compile step sees the source
     * and names the cached file after it; the runs only see that file id.
     */
    private static GoJudgeResult adder(GoJudgeCommand command) {
        if (command.copyOutCached() != null) {
            boolean wrongSource = command.copyIn().values().stream()
                    .anyMatch(file -> file.content() != null && file.content().contains("wrong"));
            return new GoJudgeResult("Accepted", 0, null, 0, 0, Map.of(),
                    Map.of(command.copyOutCached().get(0), wrongSource ? "FILE-wrong" : "FILE"), null);
        }
        String[] numbers = command.files().get(0).content().trim().split("\\s+");
        long sum = Long.parseLong(numbers[0]) + Long.parseLong(numbers[1]);
        boolean wrong = command.copyIn().values().stream()
                .anyMatch(file -> "FILE-wrong".equals(file.fileId()));
        return new GoJudgeResult("Accepted", 0, null, 5_000_000, 2048 * 1024,
                Map.of("stdout", (wrong ? sum + 1 : sum) + "\n"), null, null);
    }

    private ResultActions submit(long contestId, long problemId, String source, long userId) throws Exception {
        Map<String, Object> body = new HashMap<>();
        body.put("problemId", problemId);
        body.put("language", "PYTHON3");
        body.put("sourceCode", source);
        body.put("contestId", contestId);
        return mvc.perform(post("/api/submissions").with(as(userId))
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)));
    }

    private long idOf(ResultActions result) throws Exception {
        String body = result.andExpect(status().isAccepted()).andReturn().getResponse().getContentAsString();
        return json.readTree(body).get("id").asLong();
    }

    private void awaitStatus(long submission, String expected) {
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> assertThat(jdbc.queryForObject(
                "SELECT status FROM submissions WHERE id = ?", String.class, submission)).isEqualTo(expected));
    }

    private Map<String, Object> score(long contestId, long userId) {
        return jdbc.queryForMap("SELECT total_score, penalty_minutes, solved_count FROM contest_participants "
                + "WHERE contest_id = ? AND user_id = ?", contestId, userId);
    }

    private long contest(String slug, Instant start, Instant end) {
        jdbc.update("INSERT INTO contests (slug, title, organizer_id, start_time, end_time, status) "
                + "VALUES (?, ?, ?, ?, ?, 'UPCOMING')", slug, slug, organizer, utc(start), utc(end));
        return id("SELECT id FROM contests WHERE slug = '" + slug + "'");
    }

    private void addProblem(long contestId, long problemId, String label, int points) {
        jdbc.update("INSERT INTO contest_problems (contest_id, problem_id, label, order_index, max_points) "
                + "VALUES (?, ?, ?, ?, ?)", contestId, problemId, label, label.charAt(0) - 'A' + 1, points);
    }

    private void register(long contestId, long userId) {
        jdbc.update("INSERT INTO contest_participants (contest_id, user_id) VALUES (?, ?)", contestId, userId);
    }

    private void insertJudged(long contestId, long userId, long problemId, String verdict, Instant submittedAt) {
        jdbc.update("INSERT INTO submissions (user_id, problem_id, contest_id, language, source_code, status, "
                        + "verdict, passed_test_cases, total_test_cases, submitted_at, judged_at) "
                        + "VALUES (?, ?, ?, 'PYTHON3', 'x', 'COMPLETED', ?, 0, 1, ?, ?)",
                userId, problemId, contestId, verdict, utc(submittedAt), utc(Instant.now()));
    }

    private static Instant future(int minutes) {
        return Instant.now().plus(minutes, ChronoUnit.MINUTES);
    }

    private static Instant past(int minutes) {
        return Instant.now().minus(minutes, ChronoUnit.MINUTES);
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }

    private static RequestPostProcessor as(long userId) {
        UserPrincipal principal = new UserPrincipal(userId, "user" + userId, UserRole.CODER);
        return SecurityMockMvcRequestPostProcessors.authentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    private long id(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }
}
