package com.codearena.modules.submission;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.submission.judge.GoJudgeClient;
import com.codearena.modules.submission.judge.GoJudgeCommand;
import com.codearena.modules.submission.judge.GoJudgeException;
import com.codearena.modules.submission.judge.GoJudgeResult;
import com.codearena.modules.user.UserRole;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Full pipeline over the real Flyway schema and seed data; only go-judge is faked. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:submission_api;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SubmissionApiTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private ObjectMapper json;
    @MockitoBean
    private GoJudgeClient goJudge;

    private long coder;
    private long otherCoder;
    private long problem;

    @BeforeEach
    void loadSeedIds() {
        coder = id("SELECT id FROM users WHERE username = 'coder_a'");
        otherCoder = id("SELECT id FROM users WHERE username = 'coder_b'");
        problem = id("SELECT id FROM problems WHERE slug = 'sum-two-numbers'");
    }

    @Test
    void returnsQueuedIdImmediatelyAndJudgesInTheBackground() throws Exception {
        CountDownLatch release = new CountDownLatch(1);
        when(goJudge.run(any())).thenAnswer(call -> {
            assertThat(release.await(10, TimeUnit.SECONDS)).isTrue();
            return adder(call.getArgument(0));
        });

        String body = submit(request(problem, "CPP17", "int main() {}"), as(coder))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status").value("QUEUED"))
                .andExpect(jsonPath("$.userId").value(coder))
                .andExpect(jsonPath("$.submittedAt").exists())
                .andReturn().getResponse().getContentAsString();
        long submission = json.readTree(body).get("id").asLong();
        release.countDown();

        awaitStatus(submission, "COMPLETED");
        mvc.perform(get("/api/submissions/{id}", submission).with(as(coder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict").value("ACCEPTED"))
                .andExpect(jsonPath("$.passedTestCases").value(4))
                .andExpect(jsonPath("$.totalTestCases").value(4))
                .andExpect(jsonPath("$.executionTimeMs").value(5))
                .andExpect(jsonPath("$.memoryUsedKb").value(2048))
                .andExpect(jsonPath("$.judgedAt").exists());
        verify(goJudge).deleteFile("FILE");
    }

    @Test
    void endsInSystemErrorWhenGoJudgeIsDown() throws Exception {
        when(goJudge.run(any())).thenThrow(new GoJudgeException("down"));

        long submission = submitAndGetId(request(problem, "PYTHON3", "print(1)"));

        awaitStatus(submission, "SYSTEM_ERROR");
        mvc.perform(get("/api/submissions/{id}", submission).with(as(coder)))
                .andExpect(jsonPath("$.verdict").value("SYSTEM_ERROR"))
                .andExpect(jsonPath("$.errorMessage").value("Judge service is unavailable"));
    }

    @Test
    void hidesSubmissionsFromOtherUsersButNotFromAdmins() throws Exception {
        when(goJudge.run(any())).thenAnswer(call -> adder(call.getArgument(0)));
        long submission = submitAndGetId(request(problem, "CPP17", "int main() {}"));
        awaitStatus(submission, "COMPLETED");

        mvc.perform(get("/api/submissions/{id}", submission).with(as(otherCoder)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/submissions/{id}", submission)
                        .with(as(999, UserRole.ADMIN)))
                .andExpect(status().isOk());
        mvc.perform(get("/api/submissions/{id}", submission))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/submissions/{id}", "abc").with(as(coder)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidRequests() throws Exception {
        submit(request(problem, "RUBY", "puts 1"), as(coder)).andExpect(status().isBadRequest());
        submit(request(problem, "CPP17", "   "), as(coder)).andExpect(status().isBadRequest());
        submit(request(problem, "CPP17", "x".repeat(64 * 1024 + 1)), as(coder)).andExpect(status().isBadRequest());
        submit(request(problem, "CPP17", "a\u0000b"), as(coder)).andExpect(status().isBadRequest());
        submit(request(999_999, "CPP17", "code"), as(coder)).andExpect(status().isNotFound());

        Map<String, Object> inUnknownContest = request(problem, "CPP17", "code");
        inUnknownContest.put("contestId", 999_999);
        submit(inUnknownContest, as(coder)).andExpect(status().isNotFound());

        Map<String, Object> inMatchAndContest = request(problem, "CPP17", "code");
        inMatchAndContest.put("matchId", 1);
        inMatchAndContest.put("contestId", 1);
        submit(inMatchAndContest, as(coder)).andExpect(status().isBadRequest());

        mvc.perform(post("/api/submissions").with(as(coder))
                        .contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest());

        long hidden = id("SELECT MIN(id) FROM problems WHERE status <> 'PUBLISHED'");
        submit(request(hidden, "CPP17", "code"), as(coder)).andExpect(status().isNotFound());
    }

    /** Pretends to be go-judge running a correct A+B solution. */
    private static GoJudgeResult adder(GoJudgeCommand command) {
        if (command.copyOutCached() != null) {
            return new GoJudgeResult("Accepted", 0, null, 0, 0, Map.of(),
                    Map.of(command.copyOutCached().get(0), "FILE"), null);
        }
        String[] numbers = command.files().get(0).content().trim().split("\\s+");
        long sum = Long.parseLong(numbers[0]) + Long.parseLong(numbers[1]);
        return new GoJudgeResult("Accepted", 0, null, 5_000_000, 2048 * 1024,
                Map.of("stdout", sum + "\n"), null, null);
    }

    private static Map<String, Object> request(long problemId, String language, String source) {
        Map<String, Object> body = new HashMap<>();
        body.put("problemId", problemId);
        body.put("language", language);
        body.put("sourceCode", source);
        return body;
    }

    private ResultActions submit(Map<String, Object> body, RequestPostProcessor user) throws Exception {
        return mvc.perform(post("/api/submissions").with(user)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)));
    }

    private long submitAndGetId(Map<String, Object> body) throws Exception {
        String response = submit(body, as(coder)).andExpect(status().isAccepted())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("id").asLong();
    }

    private void awaitStatus(long submission, String expected) {
        await().atMost(Duration.ofSeconds(10)).untilAsserted(() -> assertThat(jdbc.queryForObject(
                "SELECT status FROM submissions WHERE id = ?", String.class, submission)).isEqualTo(expected));
    }

    private static RequestPostProcessor as(long userId) {
        return as(userId, UserRole.CODER);
    }

    /** Same principal type the JWT filter creates, so the test covers how the controller reads the id. */
    private static RequestPostProcessor as(long userId, UserRole role) {
        UserPrincipal principal = new UserPrincipal(userId, "user" + userId, role);
        return SecurityMockMvcRequestPostProcessors.authentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }

    private long id(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }
}
