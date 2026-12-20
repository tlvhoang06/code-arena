package com.codearena.modules.contest;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.contest.service.ContestStatusScheduler;
import com.codearena.modules.user.UserRole;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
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

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** {@code /api/contests} (api-contract §8.1–8.5) and the status sweep, over the real Flyway schema and seed. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:contest_api;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate",
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false",
        "app.room.scheduler.enabled=false",
        // The sweep is run by hand in the tests below.
        "app.contest.initial-delay-ms=3600000"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ContestApiTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private ObjectMapper json;
    @Autowired
    private ContestStatusScheduler scheduler;
    @MockitoBean
    private SimpMessageSendingOperations messaging;

    private long organizer;
    private long admin;
    private long coder;
    private long otherCoder;
    private long sumProblem;
    private long twoSumProblem;
    private long draftProblem;
    private final List<Long> contestIds = new ArrayList<>();

    @BeforeEach
    void loadSeedIds() {
        Mockito.reset(messaging);
        organizer = id("SELECT id FROM users WHERE username = 'organizer_1'");
        admin = id("SELECT id FROM users WHERE username = 'admin_1'");
        coder = id("SELECT id FROM users WHERE username = 'coder_a'");
        otherCoder = id("SELECT id FROM users WHERE username = 'coder_b'");
        sumProblem = id("SELECT id FROM problems WHERE slug = 'sum-two-numbers'");
        twoSumProblem = id("SELECT id FROM problems WHERE slug = 'two-sum'");
        draftProblem = id("SELECT id FROM problems WHERE slug = 'count-distinct-elements'");
    }

    @AfterEach
    void cleanup() {
        jdbc.query("SELECT id FROM contests WHERE slug LIKE 'ct-%'", rs -> {
            contestIds.add(rs.getLong(1));
        });
        for (Long contestId : contestIds) {
            jdbc.update("DELETE FROM contests WHERE id = ?", contestId);
        }
        contestIds.clear();
        jdbc.update("DELETE FROM users WHERE username LIKE 'ct_test_%'");
    }

    @Test
    void organizerCreatesAContestAndSeesItsProblemsBeforeTheStart() throws Exception {
        Map<String, Object> body = contestBody("ct-create", future(60), future(180));
        body.put("problems", List.of(
                problem(sumProblem, "A", 1, null),
                problem(twoSumProblem, "B", 2, 200)));

        long contestId = idOf(send(post("/api/contests"), body, as(organizer, UserRole.ORGANIZER))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.slug").value("ct-create"))
                .andExpect(jsonPath("$.organizerId").value(organizer))
                .andExpect(jsonPath("$.status").value("UPCOMING"))
                .andExpect(jsonPath("$.participantCount").value(0))
                .andExpect(jsonPath("$.isRegistered").value(false))
                .andExpect(jsonPath("$.problems.length()").value(2))
                .andExpect(jsonPath("$.problems[0].label").value("A"))
                .andExpect(jsonPath("$.problems[0].title").value("A + B Problem"))
                .andExpect(jsonPath("$.problems[0].maxPoints").value(100))
                .andExpect(jsonPath("$.problems[1].maxPoints").value(200)));

        assertThat(jdbc.queryForObject("SELECT status FROM contests WHERE id = ?", String.class, contestId))
                .isEqualTo("UPCOMING");
        mvc.perform(get("/api/contests/{id}", contestId).with(as(admin, UserRole.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.problems.length()").value(2));
    }

    @Test
    void onlyOrganizersAndAdminsCanCreate() throws Exception {
        Map<String, Object> body = contestBody("ct-forbidden", future(60), future(120));

        send(post("/api/contests"), body, null).andExpect(status().isUnauthorized());
        send(post("/api/contests"), body, as(coder, UserRole.CODER)).andExpect(status().isForbidden());
        send(post("/api/contests"), body, as(admin, UserRole.ADMIN)).andExpect(status().isCreated());
    }

    @Test
    void rejectsInvalidContests() throws Exception {
        RequestPostProcessor org = as(organizer, UserRole.ORGANIZER);

        send(post("/api/contests"), contestBody("ct-past", past(10), future(60)), org)
                .andExpect(status().isBadRequest());
        Instant start = future(60);
        send(post("/api/contests"), contestBody("ct-window", start, start), org)
                .andExpect(status().isBadRequest());
        send(post("/api/contests"), contestBody("ct-window", start, start.minusSeconds(60)), org)
                .andExpect(status().isBadRequest());

        Map<String, Object> noTitle = contestBody("ct-no-title", future(60), future(120));
        noTitle.put("title", " ");
        send(post("/api/contests"), noTitle, org).andExpect(status().isBadRequest());

        Map<String, Object> sameLabel = contestBody("ct-same-label", future(60), future(120));
        sameLabel.put("problems", List.of(problem(sumProblem, "A", 1, null), problem(twoSumProblem, "A", 2, null)));
        send(post("/api/contests"), sameLabel, org).andExpect(status().isBadRequest());

        Map<String, Object> zeroPoints = contestBody("ct-zero-points", future(60), future(120));
        zeroPoints.put("problems", List.of(problem(sumProblem, "A", 1, 0)));
        send(post("/api/contests"), zeroPoints, org).andExpect(status().isBadRequest());

        Map<String, Object> draft = contestBody("ct-draft", future(60), future(120));
        draft.put("problems", List.of(problem(draftProblem, "A", 1, null)));
        send(post("/api/contests"), draft, org).andExpect(status().isBadRequest());

        send(post("/api/contests"), contestBody("ct-dup", future(60), future(120)), org)
                .andExpect(status().isCreated());
        send(post("/api/contests"), contestBody("ct-dup", future(60), future(120)), org)
                .andExpect(status().isConflict());

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM contests WHERE slug LIKE 'ct-%'", Integer.class))
                .isEqualTo(1);
    }

    @Test
    void editsOnlyUpcomingContestsOfTheirOwnOrganizer() throws Exception {
        long otherOrganizer = insertUser("ct_test_org2", "ORGANIZER");
        Map<String, Object> body = contestBody("ct-edit", future(60), future(120));
        body.put("problems", List.of(problem(sumProblem, "A", 1, null)));
        long contestId = idOf(send(post("/api/contests"), body, as(organizer, UserRole.ORGANIZER))
                .andExpect(status().isCreated()));

        Map<String, Object> changed = contestBody("ct-edit-2", future(90), future(150));
        changed.put("title", "Renamed");
        changed.put("problems", List.of(problem(twoSumProblem, "A", 1, 300), problem(sumProblem, "B", 2, null)));

        send(put("/api/contests/" + contestId), changed, as(otherOrganizer, UserRole.ORGANIZER))
                .andExpect(status().isForbidden());
        send(put("/api/contests/999999"), changed, as(admin, UserRole.ADMIN))
                .andExpect(status().isNotFound());
        send(put("/api/contests/" + contestId), changed, as(organizer, UserRole.ORGANIZER))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slug").value("ct-edit-2"))
                .andExpect(jsonPath("$.title").value("Renamed"))
                .andExpect(jsonPath("$.problems.length()").value(2))
                .andExpect(jsonPath("$.problems[0].problemId").value(twoSumProblem))
                .andExpect(jsonPath("$.problems[0].maxPoints").value(300));

        long running = insertContest("ct-running", past(10), future(60), "ACTIVE");
        send(put("/api/contests/" + running), contestBody("ct-running", future(60), future(120)),
                as(organizer, UserRole.ORGANIZER))
                .andExpect(status().isConflict());
    }

    @Test
    void hidesProblemsUntilTheCallerMaySeeThem() throws Exception {
        long upcoming = insertContest("ct-vis-upcoming", future(60), future(120), "UPCOMING");
        long active = insertContest("ct-vis-active", past(10), future(60), "ACTIVE");
        long closed = insertContest("ct-vis-closed", past(120), past(60), "CLOSED");
        for (long contestId : List.of(upcoming, active, closed)) {
            addProblem(contestId, sumProblem, "A", 1);
            register(contestId, coder);
        }

        // Registered: not before the start, then yes.
        expectProblems(upcoming, coder, 0);
        expectProblems(active, coder, 1);
        expectProblems(closed, coder, 1);
        // Not registered: only once the contest is over.
        expectProblems(upcoming, otherCoder, 0);
        expectProblems(active, otherCoder, 0);
        expectProblems(closed, otherCoder, 1);

        mvc.perform(get("/api/contests/{id}", active).with(as(coder, UserRole.CODER)))
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.isRegistered").value(true))
                .andExpect(jsonPath("$.participantCount").value(1));
        mvc.perform(get("/api/contests/999999").with(as(coder, UserRole.CODER)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/contests/abc").with(as(coder, UserRole.CODER)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void registersOnceAndNotAfterTheEnd() throws Exception {
        long active = insertContest("ct-reg-active", past(10), future(60), "ACTIVE");
        long closed = insertContest("ct-reg-closed", past(120), past(60), "CLOSED");

        mvc.perform(post("/api/contests/{id}/register", active).with(as(coder, UserRole.CODER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contestId").value(active))
                .andExpect(jsonPath("$.userId").value(coder))
                .andExpect(jsonPath("$.registeredAt").exists())
                .andExpect(jsonPath("$.message").value("Successfully registered"));
        mvc.perform(post("/api/contests/{id}/register", active).with(as(coder, UserRole.CODER)))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/contests/{id}/register", closed).with(as(coder, UserRole.CODER)))
                .andExpect(status().isConflict());
        mvc.perform(post("/api/contests/999999/register").with(as(coder, UserRole.CODER)))
                .andExpect(status().isNotFound());

        assertThat(jdbc.queryForObject(
                "SELECT COUNT(*) FROM contest_participants WHERE contest_id = ? AND user_id = ?",
                Integer.class, active, coder)).isEqualTo(1);
    }

    @Test
    void listsAndFiltersByTheStatusTheClockGives() throws Exception {
        long upcoming = insertContest("ct-list-upcoming", future(60), future(120), "UPCOMING");
        // The column still says UPCOMING: the list must follow the times, not wait for the sweep.
        long active = insertContest("ct-list-active", past(10), future(60), "UPCOMING");

        mvc.perform(get("/api/contests").param("status", "ACTIVE").param("size", "100")
                        .with(as(coder, UserRole.CODER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].id", hasItem((int) active)))
                .andExpect(jsonPath("$.content[*].id", not(hasItem((int) upcoming))));
        mvc.perform(get("/api/contests").param("status", "upcoming").param("size", "100")
                        .with(as(coder, UserRole.CODER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].id", hasItem((int) upcoming)));
        mvc.perform(get("/api/contests").param("sort", "title,asc").with(as(coder, UserRole.CODER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20));

        mvc.perform(get("/api/contests").param("status", "RUNNING").with(as(coder, UserRole.CODER)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/contests").param("sort", "slug,asc").with(as(coder, UserRole.CODER)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/contests").param("page", "-1").with(as(coder, UserRole.CODER)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void sweepMovesTheStatusWithTheClockAndAnnouncesIt() {
        long contestId = insertContest("ct-sweep", past(1), future(60), "UPCOMING");

        scheduler.sweep();

        assertThat(statusOf(contestId)).isEqualTo("ACTIVE");
        ArgumentCaptor<Object> message = ArgumentCaptor.forClass(Object.class);
        verify(messaging).convertAndSend(eq("/topic/contest/" + contestId), message.capture());
        Map<?, ?> envelope = json.convertValue(message.getValue(), Map.class);
        assertThat(envelope.get("type")).isEqualTo("CONTEST_STATUS_CHANGED");
        assertThat(envelope.get("serverTime")).isNotNull();
        Map<?, ?> data = (Map<?, ?>) envelope.get("data");
        assertThat(data.get("previousStatus")).isEqualTo("UPCOMING");
        assertThat(data.get("newStatus")).isEqualTo("ACTIVE");

        jdbc.update("UPDATE contests SET end_time = ? WHERE id = ?", utc(past(1)), contestId);
        scheduler.sweep();
        scheduler.sweep();

        assertThat(statusOf(contestId)).isEqualTo("CLOSED");
        // UPCOMING→ACTIVE, then ACTIVE→CLOSED once, however many sweeps run.
        verify(messaging, times(2)).convertAndSend(eq("/topic/contest/" + contestId), any(Object.class));
    }

    private void expectProblems(long contestId, long userId, int count) throws Exception {
        mvc.perform(get("/api/contests/{id}", contestId).with(as(userId, UserRole.CODER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.problems.length()").value(count));
    }

    private ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request,
                               Map<String, Object> body, RequestPostProcessor user) throws Exception {
        request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return mvc.perform(user == null ? request : request.with(user));
    }

    private long idOf(ResultActions result) throws Exception {
        long contestId = json.readTree(result.andReturn().getResponse().getContentAsString()).get("id").asLong();
        contestIds.add(contestId);
        return contestId;
    }

    private static Map<String, Object> contestBody(String slug, Instant start, Instant end) {
        Map<String, Object> body = new HashMap<>();
        body.put("slug", slug);
        body.put("title", "Contest " + slug);
        body.put("description", "Test contest");
        body.put("startTime", start.toString());
        body.put("endTime", end.toString());
        return body;
    }

    private static Map<String, Object> problem(long problemId, String label, int orderIndex, Integer maxPoints) {
        Map<String, Object> problem = new HashMap<>();
        problem.put("problemId", problemId);
        problem.put("label", label);
        problem.put("orderIndex", orderIndex);
        problem.put("maxPoints", maxPoints);
        return problem;
    }

    private long insertContest(String slug, Instant start, Instant end, String status) {
        jdbc.update("INSERT INTO contests (slug, title, organizer_id, start_time, end_time, status) "
                + "VALUES (?, ?, ?, ?, ?, ?)", slug, "Contest " + slug, organizer, utc(start), utc(end), status);
        long contestId = id("SELECT id FROM contests WHERE slug = '" + slug + "'");
        contestIds.add(contestId);
        return contestId;
    }

    private void addProblem(long contestId, long problemId, String label, int orderIndex) {
        jdbc.update("INSERT INTO contest_problems (contest_id, problem_id, label, order_index, max_points) "
                + "VALUES (?, ?, ?, ?, 100)", contestId, problemId, label, orderIndex);
    }

    private void register(long contestId, long userId) {
        jdbc.update("INSERT INTO contest_participants (contest_id, user_id) VALUES (?, ?)", contestId, userId);
    }

    private long insertUser(String username, String role) {
        jdbc.update("INSERT INTO users (username, email, password_hash, display_name, role) VALUES (?, ?, ?, ?, ?)",
                username, username + "@codearena.dev", "$2a$10$hash", username, role);
        return id("SELECT id FROM users WHERE username = '" + username + "'");
    }

    private String statusOf(long contestId) {
        return jdbc.queryForObject("SELECT status FROM contests WHERE id = ?", String.class, contestId);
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

    private static RequestPostProcessor as(long userId, UserRole role) {
        UserPrincipal principal = new UserPrincipal(userId, "user" + userId, role);
        return SecurityMockMvcRequestPostProcessors.authentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    private long id(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }
}
