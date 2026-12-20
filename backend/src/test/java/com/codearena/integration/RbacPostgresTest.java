package com.codearena.integration;

import com.codearena.modules.auth.JwtProperties;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * RBAC (api-contract §1.3, §5): each role is refused with 403 where it has no right, and nothing is written.
 * The role is read from the database on every request, so a token cannot grant more than the account has.
 */
class RbacPostgresTest extends PostgresIntegrationTest {

    @Autowired
    private JwtProperties jwtProperties;

    private TestUser coder;
    private TestUser organizer;
    private TestUser setter;
    private TestUser otherSetter;
    private TestUser admin;
    private long problemId;

    @BeforeEach
    void setUp() throws Exception {
        coder = newUser("CODER");
        organizer = newUser("ORGANIZER");
        setter = newUser("SETTER");
        otherSetter = newUser("SETTER");
        admin = seedUser("admin_1");
        problemId = body(send(post("/api/problems"), problemBody(unique("rbac")), setter.token())
                .andExpect(status().isCreated())).get("id").asLong();
    }

    @Test
    void codersAndOrganizersCannotAuthorProblems() throws Exception {
        for (TestUser user : List.of(coder, organizer)) {
            forbidden(send(post("/api/problems"), problemBody(unique("nope")), user.token()));
            forbidden(send(put("/api/problems/" + problemId), problemBody(unique("nope")), user.token()));
            forbidden(send(post("/api/problems/" + problemId + "/testcases"),
                    Map.of("testCases", List.of(testCase(1, true))), user.token()));
            forbidden(send(post("/api/problems/" + problemId + "/submit-review"), null, user.token()));
            forbidden(send(get("/api/problems/mine"), null, user.token()));
        }
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM problems WHERE slug LIKE 'nope-%'", Integer.class))
                .isZero();
        assertThat(testCaseCount()).isZero();
    }

    @Test
    void onlyAdminsReachTheAdminEndpoints() throws Exception {
        for (TestUser user : List.of(coder, organizer, setter)) {
            forbidden(send(get("/api/admin/problems"), null, user.token()));
            forbidden(send(patch("/api/admin/problems/" + problemId + "/status"),
                    Map.of("status", "PENDING_REVIEW"), user.token()));
            forbidden(send(patch("/api/admin/users/" + coder.id() + "/status"),
                    Map.of("isLocked", true), user.token()));
        }
        assertThat(problemStatus()).isEqualTo("DRAFT");
        assertThat(jdbc.queryForObject("SELECT is_locked FROM users WHERE id = ?", Boolean.class, coder.id()))
                .isFalse();

        send(get("/api/admin/problems"), null, admin.token()).andExpect(status().isOk());
    }

    @Test
    void settersCannotTouchProblemsOfAnotherSetter() throws Exception {
        forbidden(send(put("/api/problems/" + problemId), problemBody(unique("steal")), otherSetter.token()));
        forbidden(send(post("/api/problems/" + problemId + "/testcases"),
                Map.of("testCases", List.of(testCase(1, true))), otherSetter.token()));
        forbidden(send(post("/api/problems/" + problemId + "/submit-review"), null, otherSetter.token()));
        // Not even visible to them while it is a draft.
        send(get("/api/problems/" + problemId), null, otherSetter.token()).andExpect(status().isNotFound());

        assertThat(testCaseCount()).isZero();
        assertThat(problemStatus()).isEqualTo("DRAFT");
    }

    @Test
    void adminsMayEditAnyProblemButOnlyItsSetterSubmitsItForReview() throws Exception {
        send(post("/api/problems/" + problemId + "/testcases"),
                Map.of("testCases", List.of(testCase(1, true))), admin.token())
                .andExpect(status().isCreated());
        // submit-review is SETTER-only (§5.8); an admin moves the status through §5.6 instead.
        forbidden(send(post("/api/problems/" + problemId + "/submit-review"), null, admin.token()));
        send(post("/api/problems/" + problemId + "/submit-review"), null, setter.token())
                .andExpect(status().isOk());
    }

    @Test
    void aTokenClaimingAdminDoesNotMakeACoderAnAdmin() throws Exception {
        String forged = AuthJwtPostgresTest.forgedToken(coder.id(), "ADMIN", jwtProperties.getSecret());

        forbidden(send(get("/api/admin/problems"), null, forged));
        forbidden(send(post("/api/problems"), problemBody(unique("nope")), forged));
    }

    @Test
    void aDemotedUserLosesTheRoleOnTheNextRequest() throws Exception {
        send(get("/api/problems/mine"), null, setter.token()).andExpect(status().isOk());

        jdbc.update("UPDATE users SET role = 'CODER' WHERE id = ?", setter.id());

        forbidden(send(get("/api/problems/mine"), null, setter.token()));
    }

    /** 403 in the standard {@code ApiErrorResponse} shape (api-contract §1.5). */
    private static void forbidden(ResultActions result) throws Exception {
        result.andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"))
                .andExpect(jsonPath("$.timestamp").exists());
    }

    private int testCaseCount() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM test_cases WHERE problem_id = ?", Integer.class, problemId);
    }

    private String problemStatus() {
        return jdbc.queryForObject("SELECT status FROM problems WHERE id = ?", String.class, problemId);
    }
}
