package com.codearena.modules.submission;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.Submission;
import com.codearena.modules.submission.domain.SubmissionRepository;
import com.codearena.modules.submission.domain.Verdict;
import com.codearena.modules.user.UserRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Submission history (contract §6.3) and who may read a submission's source code. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:submission_history_api;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SubmissionHistoryApiTest {

    private static final String SECRET_SOURCE = "int main() { /* my private solution */ }";

    @Autowired
    private MockMvc mvc;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private SubmissionRepository repository;

    private long coder;
    private long otherCoder;
    private long firstProblem;
    private long secondProblem;
    private List<Long> coderSubmissions;

    /** 25 judged submissions for coder_a (execution time 10..250 ms) and 2 for coder_b. */
    @BeforeEach
    void seedHistory() {
        jdbc.update("DELETE FROM submissions");
        coder = id("SELECT id FROM users WHERE username = 'coder_a'");
        otherCoder = id("SELECT id FROM users WHERE username = 'coder_b'");
        List<Long> problems = jdbc.queryForList(
                "SELECT id FROM problems WHERE status = 'PUBLISHED' ORDER BY id LIMIT 2", Long.class);
        firstProblem = problems.get(0);
        secondProblem = problems.get(1);

        coderSubmissions = new java.util.ArrayList<>();
        for (int i = 1; i <= 25; i++) {
            Submission submission = Submission.queued(coder, i % 2 == 0 ? secondProblem : firstProblem,
                    Language.CPP17, i == 1 ? SECRET_SOURCE : "code " + i);
            submission.complete(i % 5 == 0 ? Verdict.WRONG_ANSWER : Verdict.ACCEPTED, i * 10, 1000 + i, 1, 1,
                    null, i == 1 ? "Runtime error on test 3" : null);
            coderSubmissions.add(repository.save(submission).getId());
        }
        for (int i = 0; i < 2; i++) {
            Submission submission = Submission.queued(otherCoder, firstProblem, Language.PYTHON3, "print(1)");
            submission.complete(Verdict.ACCEPTED, 5, 500, 1, 1, null, null);
            repository.save(submission);
        }
    }

    @Test
    void returnsTheFirstPageNewestFirstInTheContractShape() throws Exception {
        long newest = coderSubmissions.get(24);

        mvc.perform(get("/api/submissions/me").with(as(coder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(20))
                .andExpect(jsonPath("$.totalElements").value(25))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content.length()").value(20))
                .andExpect(jsonPath("$.content[0].id").value(newest))
                .andExpect(jsonPath("$.content[0].problemId").value(firstProblem))
                .andExpect(jsonPath("$.content[0].problemTitle").value(title(firstProblem)))
                .andExpect(jsonPath("$.content[1].problemTitle").value(title(secondProblem)))
                .andExpect(jsonPath("$.content[0].language").value("CPP17"))
                .andExpect(jsonPath("$.content[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.content[0].verdict").value("WRONG_ANSWER"))
                .andExpect(jsonPath("$.content[0].executionTimeMs").value(250))
                .andExpect(jsonPath("$.content[0].memoryUsedKb").value(1025))
                .andExpect(jsonPath("$.content[0].submittedAt").exists());
    }

    @Test
    void servesTheOtherPagesAndKeepsRowsInOrder() throws Exception {
        mvc.perform(get("/api/submissions/me").param("page", "1").with(as(coder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.content.length()").value(5))
                .andExpect(jsonPath("$.content[0].id").value(coderSubmissions.get(4)))
                .andExpect(jsonPath("$.content[4].id").value(coderSubmissions.get(0)));

        mvc.perform(get("/api/submissions/me").param("page", "9").with(as(coder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(0))
                .andExpect(jsonPath("$.totalElements").value(25));
    }

    @Test
    void sortsByTheWhitelistedFields() throws Exception {
        mvc.perform(get("/api/submissions/me").param("sort", "executionTimeMs,asc").param("size", "3")
                        .with(as(coder)))
                .andExpect(jsonPath("$.content[0].executionTimeMs").value(10))
                .andExpect(jsonPath("$.content[2].executionTimeMs").value(30));
        mvc.perform(get("/api/submissions/me").param("sort", "id,asc").param("size", "2").with(as(coder)))
                .andExpect(jsonPath("$.content[0].id").value(coderSubmissions.get(0)));
        mvc.perform(get("/api/submissions/me").param("sort", "memoryUsedKb").param("size", "1").with(as(coder)))
                .andExpect(jsonPath("$.content[0].memoryUsedKb").value(1025));
    }

    @Test
    void capsTheSizeAtOneHundred() throws Exception {
        mvc.perform(get("/api/submissions/me").param("size", "1000").with(as(coder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.size").value(100))
                .andExpect(jsonPath("$.content.length()").value(25))
                .andExpect(jsonPath("$.totalPages").value(1));
    }

    @Test
    void rejectsBadPagingAndSortWithA400() throws Exception {
        mvc.perform(get("/api/submissions/me").param("page", "-1").with(as(coder)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/submissions/me").param("size", "0").with(as(coder)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/submissions/me").param("size", "many").with(as(coder)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/submissions/me").param("sort", "sourceCode,asc").with(as(coder)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Unsupported sort property: sourceCode"));
        mvc.perform(get("/api/submissions/me").param("sort", "userId,asc").with(as(coder)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/submissions/me").param("sort", "submittedAt,sideways").with(as(coder)))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/submissions/me").param("sort", "id,asc,desc").with(as(coder)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void listsOnlyTheCallersOwnSubmissions() throws Exception {
        mvc.perform(get("/api/submissions/me").with(as(otherCoder)))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.content[0].language").value("PYTHON3"));

        mvc.perform(get("/api/submissions/me").with(as(999, UserRole.ADMIN)))
                .andExpect(jsonPath("$.totalElements").value(0));

        mvc.perform(get("/api/submissions/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void theHistoryNeverContainsSourceCodeOrJudgeMessages() throws Exception {
        mvc.perform(get("/api/submissions/me").param("sort", "id,asc").param("size", "1").with(as(coder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].sourceCode").doesNotExist())
                .andExpect(jsonPath("$.content[0].compileOutput").doesNotExist())
                .andExpect(jsonPath("$.content[0].errorMessage").doesNotExist())
                .andExpect(content().string(not(containsString("private solution"))))
                .andExpect(content().string(not(containsString("Runtime error"))));
    }

    @Test
    void onlyTheOwnerAndAnAdminCanReadTheSourceCode() throws Exception {
        long submission = coderSubmissions.get(0);

        mvc.perform(get("/api/submissions/{id}", submission).with(as(coder)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sourceCode").value(SECRET_SOURCE))
                .andExpect(jsonPath("$.errorMessage").value("Runtime error on test 3"));
        mvc.perform(get("/api/submissions/{id}", submission).with(as(999, UserRole.ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sourceCode").value(SECRET_SOURCE));

        for (UserRole role : List.of(UserRole.CODER, UserRole.SETTER, UserRole.ORGANIZER)) {
            mvc.perform(get("/api/submissions/{id}", submission).with(as(otherCoder, role)))
                    .andExpect(status().isNotFound())
                    .andExpect(content().string(not(containsString("private solution"))));
        }
        mvc.perform(get("/api/submissions/{id}", submission)).andExpect(status().isUnauthorized());
    }

    private String title(long problemId) {
        return jdbc.queryForObject("SELECT title FROM problems WHERE id = ?", String.class, problemId);
    }

    private long id(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }

    private static RequestPostProcessor as(long userId) {
        return as(userId, UserRole.CODER);
    }

    private static RequestPostProcessor as(long userId, UserRole role) {
        UserPrincipal principal = new UserPrincipal(userId, "user" + userId, role);
        return SecurityMockMvcRequestPostProcessors.authentication(
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities()));
    }
}
