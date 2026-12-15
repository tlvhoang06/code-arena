package com.codearena.modules.problem;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRepository;
import com.codearena.modules.user.UserRole;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
        "spring.datasource.url=jdbc:h2:mem:codearena_problem_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate",
        "app.matchmaking.scheduler.enabled=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProblemControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProblemRepository problemRepository;

    @Autowired
    private TestCaseRepository testCaseRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("DELETE FROM test_cases WHERE problem_id IN (SELECT id FROM problems WHERE slug LIKE 'ptest-%')");
        jdbcTemplate.update("DELETE FROM problems WHERE slug LIKE 'ptest-%'");
        jdbcTemplate.update("DELETE FROM users WHERE username LIKE 'ptest_%'");
    }

    @Test
    void unauthenticatedAndInvalidQueryParametersAreRejectedProperly() throws Exception {
        mockMvc.perform(get("/api/problems"))
                .andExpect(status().isUnauthorized());

        saveUser("ptest_coder", "Coder Test", UserRole.CODER);
        String coderToken = loginAndGetToken("ptest_coder");

        mockMvc.perform(get("/api/problems?sort=secretField,asc")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.message", containsString("Unsupported sort property: secretField")));

        mockMvc.perform(get("/api/problems?difficulty=INSANE")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        mockMvc.perform(get("/api/problems?page=-1")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void publishedCatalogFiltersAndDetailEnforcesRoleVisibilityAndSampleOnlyTestCases() throws Exception {
        User coder = saveUser("ptest_coder", "Coder Test", UserRole.CODER);
        User setter1 = saveUser("ptest_setter1", "Setter One", UserRole.SETTER);
        User setter2 = saveUser("ptest_setter2", "Setter Two", UserRole.SETTER);
        saveUser("ptest_admin", "Admin One", UserRole.ADMIN);

        Problem draft = saveProblem("ptest-draft", "Secret Draft", ProblemDifficulty.EASY, 900, ProblemStatus.DRAFT, setter1.getId());
        Problem published = saveProblem("ptest-dijkstra", "PTest Shortest Path", ProblemDifficulty.HARD, 1850, ProblemStatus.PUBLISHED, setter1.getId());
        saveTestCase(published.getId(), 1, "sample-in", "sample-out", true, 10);
        saveTestCase(published.getId(), 2, "hidden-in", "hidden-out", false, 90);

        String coderToken = loginAndGetToken(coder.getUsername());
        String setter1Token = loginAndGetToken(setter1.getUsername());
        String setter2Token = loginAndGetToken(setter2.getUsername());
        String adminToken = loginAndGetToken("ptest_admin");

        mockMvc.perform(get("/api/problems?difficulty=HARD&minElo=1800&maxElo=1900&keyword=PTest&sort=eloDifficulty,desc")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].slug").value("ptest-dijkstra"))
                .andExpect(jsonPath("$.content[*].status", everyItem(is("PUBLISHED"))));

        mockMvc.perform(get("/api/problems/{id}", published.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sampleTestCases", hasSize(1)))
                .andExpect(jsonPath("$.sampleTestCases[0].orderIndex").value(1))
                .andExpect(jsonPath("$.sampleTestCases[0].isSample").value(true));

        mockMvc.perform(get("/api/problems/{id}", draft.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/problems/{id}", draft.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter2Token))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/problems/{id}", draft.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"));

        mockMvc.perform(get("/api/problems/{id}", draft.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"));
    }

    @Test
    void setterLifecycleEnforcesOwnershipTransactionalTestCasesAndSubmitReview() throws Exception {
        saveUser("ptest_coder", "Coder Test", UserRole.CODER);
        User setter1 = saveUser("ptest_setter1", "Setter One", UserRole.SETTER);
        User setter2 = saveUser("ptest_setter2", "Setter Two", UserRole.SETTER);

        String coderToken = loginAndGetToken("ptest_coder");
        String setter1Token = loginAndGetToken(setter1.getUsername());
        String setter2Token = loginAndGetToken(setter2.getUsername());

        String createPayload = """
                {
                  "slug": "ptest-binary-search",
                  "title": "PTest Binary Search",
                  "description": "Find index of target",
                  "inputFormat": "n and target",
                  "outputFormat": "index or -1",
                  "constraintsText": "1 <= n <= 10^5",
                  "sampleInput": "3 2\\n1 2 3",
                  "sampleOutput": "1",
                  "editorial": "Binary search",
                  "difficulty": "EASY",
                  "eloDifficulty": 800,
                  "tags": "binary-search,array",
                  "timeLimitMs": 1000,
                  "memoryLimitMb": 256
                }
                """;

        mockMvc.perform(post("/api/problems")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isForbidden());

        MvcResult createdResult = mockMvc.perform(post("/api/problems")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.slug").value("ptest-binary-search"))
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.sampleTestCases").doesNotExist())
                .andReturn();

        long problemId = objectMapper.readTree(createdResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/problems")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isConflict());

        mockMvc.perform(put("/api/problems/{id}", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter2Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPayload))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/problems/{id}", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "slug": "ptest-binary-search",
                                  "title": "PTest Binary Search Updated",
                                  "description": "Find index of target",
                                  "inputFormat": "n and target",
                                  "outputFormat": "index or -1",
                                  "constraintsText": "1 <= n <= 10^5",
                                  "sampleInput": "3 2\\n1 2 3",
                                  "sampleOutput": "1",
                                  "difficulty": "EASY",
                                  "eloDifficulty": 800,
                                  "tags": "binary-search,array",
                                  "timeLimitMs": 1000,
                                  "memoryLimitMb": 256
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("PTest Binary Search Updated"))
                .andExpect(jsonPath("$.editorial").value("Binary search"));

        mockMvc.perform(post("/api/problems/{id}/submit-review", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/problems/{id}/testcases", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "testCases": [
                                    { "orderIndex": 1, "inputData": "a", "expectedOutput": "b", "isSample": true, "points": 10 },
                                    { "orderIndex": 1, "inputData": "c", "expectedOutput": "d", "isSample": false, "points": 10 }
                                  ]
                                }
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/problems/{id}/testcases", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "testCases": [
                                    { "orderIndex": 1, "inputData": "3 2\\n1 2 3", "expectedOutput": "1", "isSample": true, "points": 20 },
                                    { "orderIndex": 2, "inputData": "3 9\\n1 2 3", "expectedOutput": "-1", "isSample": false, "points": 80 }
                                  ]
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.problemId").value(problemId))
                .andExpect(jsonPath("$.addedCount").value(2))
                .andExpect(jsonPath("$.testCases[0].isSample").value(true))
                .andExpect(jsonPath("$.testCases[1].isSample").value(false));

        // Conflict on existing orderIndex=1 must abort the entire batch (orderIndex=3 must not persist)
        mockMvc.perform(post("/api/problems/{id}/testcases", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "testCases": [
                                    { "orderIndex": 3, "inputData": "x", "expectedOutput": "y", "isSample": false, "points": 10 },
                                    { "orderIndex": 1, "inputData": "dup", "expectedOutput": "dup", "isSample": false, "points": 10 }
                                  ]
                                }
                                """))
                .andExpect(status().isConflict());
        assertThat(testCaseRepository.countByProblemId(problemId)).isEqualTo(2L);

        mockMvc.perform(get("/api/problems/{id}", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.editorial").value("Binary search"))
                .andExpect(jsonPath("$.testCaseCount").value(2))
                .andExpect(jsonPath("$.maxOrderIndex").value(2));

        mockMvc.perform(get("/api/problems/mine?status=DRAFT")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].testCaseCount").value(2));

        mockMvc.perform(post("/api/problems/{id}/submit-review", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter2Token))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/problems/{id}/submit-review", problemId)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setter1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_REVIEW"));
    }

    @Test
    void adminQueueAndStatusModerationEnforcesRoleAndLifecycleTransitions() throws Exception {
        User coder = saveUser("ptest_coder", "Coder Test", UserRole.CODER);
        User setter1 = saveUser("ptest_setter1", "Setter One", UserRole.SETTER);
        User admin = saveUser("ptest_admin", "Admin Leader", UserRole.ADMIN);

        Problem draft = saveProblem("ptest-draft-admin", "Draft Only", ProblemDifficulty.EASY, 800, ProblemStatus.DRAFT, setter1.getId());
        Problem pending = saveProblem("ptest-pending-admin", "Pending Review", ProblemDifficulty.MEDIUM, 1400, ProblemStatus.PENDING_REVIEW, setter1.getId());
        saveTestCase(pending.getId(), 1, "1", "1", true, 100);

        String coderToken = loginAndGetToken(coder.getUsername());
        String setterToken = loginAndGetToken(setter1.getUsername());
        String adminToken = loginAndGetToken(admin.getUsername());

        mockMvc.perform(get("/api/admin/problems")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setterToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/admin/problems?status=PENDING_REVIEW&authorId=" + setter1.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].slug").value("ptest-pending-admin"))
                .andExpect(jsonPath("$.content[0].authorDisplayName").value("Setter One"))
                .andExpect(jsonPath("$.content[0].testCaseCount").value(1));

        mockMvc.perform(patch("/api/admin/problems/{id}/status", draft.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/admin/problems/{id}/status", pending.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"INVALID_VALUE\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/admin/problems/{id}/status", pending.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.approvedBy").value(admin.getId()))
                .andExpect(jsonPath("$.approvedAt").isNotEmpty());

        mockMvc.perform(patch("/api/admin/problems/{id}/status", pending.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"HIDDEN\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("HIDDEN"));

        mockMvc.perform(get("/api/problems/{id}", pending.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch("/api/admin/problems/{id}/status", pending.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"PUBLISHED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        mockMvc.perform(get("/api/problems/{id}", pending.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.editorial").doesNotExist())
                .andExpect(jsonPath("$.testCaseCount").doesNotExist())
                .andExpect(jsonPath("$.maxOrderIndex").doesNotExist());
    }

    private User saveUser(String username, String displayName, UserRole role) {
        User user = new User();
        user.setUsername(username);
        user.setEmail(username + "@example.com");
        user.setPasswordHash(passwordEncoder.encode("CodeArena123"));
        user.setDisplayName(displayName);
        user.setRole(role);
        return userRepository.saveAndFlush(user);
    }

    private Problem saveProblem(
            String slug,
            String title,
            ProblemDifficulty difficulty,
            int eloDifficulty,
            ProblemStatus status,
            Long authorId
    ) {
        Problem problem = new Problem();
        problem.setSlug(slug);
        problem.setTitle(title);
        problem.setDescription("Description for " + title);
        problem.setDifficulty(difficulty);
        problem.setEloDifficulty(eloDifficulty);
        problem.setTags("test");
        problem.setStatus(status);
        problem.setAuthorId(authorId);
        return problemRepository.saveAndFlush(problem);
    }

    private void saveTestCase(Long problemId, int orderIndex, String in, String out, boolean sample, int points) {
        TestCase tc = new TestCase();
        tc.setProblemId(problemId);
        tc.setOrderIndex(orderIndex);
        tc.setInputData(in);
        tc.setExpectedOutput(out);
        tc.setSample(sample);
        tc.setPoints(points);
        testCaseRepository.saveAndFlush(tc);
    }

    private String loginAndGetToken(String username) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "%s",
                                  "password": "CodeArena123"
                                }
                                """.formatted(username)))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }
}
