package com.codearena.integration;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Problem CRUD, test case upload and the review flow on PostgreSQL (api-contract §5):
 * {@code DRAFT → PENDING_REVIEW → PUBLISHED ⇄ HIDDEN}, and who sees the problem at each step.
 */
class ProblemWorkflowPostgresTest extends PostgresIntegrationTest {

    private TestUser setter;
    private TestUser coder;
    private TestUser admin;

    @BeforeEach
    void setUp() throws Exception {
        setter = newUser("SETTER");
        coder = newUser("CODER");
        admin = seedUser("admin_1");
    }

    @Test
    void setterCreatesReadsAndUpdatesADraft() throws Exception {
        String slug = unique("crud");
        long id = createProblem(slug);

        assertThat(jdbc.queryForMap("SELECT status, author_id FROM problems WHERE id = ?", id))
                .containsEntry("status", "DRAFT")
                .containsEntry("author_id", setter.id());
        send(get("/api/problems/" + id), null, setter.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.editorial").value("Cong hai so."))
                .andExpect(jsonPath("$.testCaseCount").value(0));
        send(get("/api/problems/mine").param("status", "DRAFT"), null, setter.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].id", hasItem((int) id)));

        Map<String, Object> changed = problemBody(slug);
        changed.put("title", "Renamed");
        changed.put("eloDifficulty", 1500);
        changed.remove("editorial"); // absent → kept (§5.4)
        send(put("/api/problems/" + id), changed, setter.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Renamed"))
                .andExpect(jsonPath("$.eloDifficulty").value(1500));
        assertThat(jdbc.queryForMap("SELECT title, elo_difficulty, editorial FROM problems WHERE id = ?", id))
                .containsEntry("title", "Renamed")
                .containsEntry("elo_difficulty", 1500)
                .containsEntry("editorial", "Cong hai so.");
    }

    @Test
    void rejectsInvalidAndDuplicateProblems() throws Exception {
        String slug = unique("dup");
        long id = createProblem(slug);

        send(post("/api/problems"), problemBody(slug), setter.token()).andExpect(status().isConflict());

        Map<String, Object> tooEasy = problemBody(unique("bad"));
        tooEasy.put("eloDifficulty", 100);
        send(post("/api/problems"), tooEasy, setter.token()).andExpect(status().isBadRequest());
        Map<String, Object> noDescription = problemBody(unique("bad"));
        noDescription.remove("description");
        send(post("/api/problems"), noDescription, setter.token()).andExpect(status().isBadRequest());
        Map<String, Object> badDifficulty = problemBody(unique("bad"));
        badDifficulty.put("difficulty", "IMPOSSIBLE");
        send(post("/api/problems"), badDifficulty, setter.token()).andExpect(status().isBadRequest());

        // Renaming onto another problem's slug is a conflict too.
        long other = createProblem(unique("dup"));
        send(put("/api/problems/" + other), problemBody(slug), setter.token()).andExpect(status().isConflict());
        send(put("/api/problems/999999999"), problemBody(unique("x")), setter.token())
                .andExpect(status().isNotFound());

        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM problems WHERE slug LIKE 'bad-%'", Integer.class))
                .isZero();
        assertThat(jdbc.queryForObject("SELECT slug FROM problems WHERE id = ?", String.class, id)).isEqualTo(slug);
    }

    @Test
    void uploadsTestCasesAsOneAllOrNothingBatch() throws Exception {
        long id = createProblem(unique("tc"));

        send(post("/api/problems/" + id + "/testcases"),
                Map.of("testCases", List.of(testCase(1, true), testCase(2, false))), setter.token())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.problemId").value(id))
                .andExpect(jsonPath("$.addedCount").value(2))
                .andExpect(jsonPath("$.testCases[0].isSample").value(true));

        // Same orderIndex twice in one body → 400; clashing with a stored one → 409 (§5.5). Nothing is added.
        send(post("/api/problems/" + id + "/testcases"),
                Map.of("testCases", List.of(testCase(3, false), testCase(3, false))), setter.token())
                .andExpect(status().isBadRequest());
        send(post("/api/problems/" + id + "/testcases"),
                Map.of("testCases", List.of(testCase(4, false), testCase(2, false))), setter.token())
                .andExpect(status().isConflict());
        send(post("/api/problems/" + id + "/testcases"), Map.of("testCases", List.of()), setter.token())
                .andExpect(status().isBadRequest());
        send(post("/api/problems/999999999/testcases"),
                Map.of("testCases", List.of(testCase(1, true))), setter.token())
                .andExpect(status().isNotFound());

        assertThat(jdbc.queryForList(
                "SELECT order_index FROM test_cases WHERE problem_id = ? ORDER BY order_index", Integer.class, id))
                .containsExactly(1, 2);
        send(get("/api/problems/" + id), null, setter.token())
                .andExpect(jsonPath("$.testCaseCount").value(2))
                .andExpect(jsonPath("$.maxOrderIndex").value(2));
    }

    @Test
    void reviewPublishAndHideDecideWhoSeesTheProblem() throws Exception {
        String slug = unique("flow");
        long id = createProblem(slug);

        // Without test cases it cannot go to review.
        send(post("/api/problems/" + id + "/submit-review"), null, setter.token()).andExpect(status().isConflict());
        addTestCases(id);

        // DRAFT: only its setter (and admins) see it.
        expectHidden(id, slug);
        send(patch("/api/admin/problems/" + id + "/status"), Map.of("status", "PUBLISHED"), admin.token())
                .andExpect(status().isConflict()); // DRAFT → PUBLISHED skips the review

        send(post("/api/problems/" + id + "/submit-review"), null, setter.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING_REVIEW"));
        send(post("/api/problems/" + id + "/submit-review"), null, setter.token()).andExpect(status().isConflict());
        send(get("/api/admin/problems").param("status", "PENDING_REVIEW").param("size", "100"), null, admin.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].id", hasItem((int) id)));
        expectHidden(id, slug);

        send(patch("/api/admin/problems/" + id + "/status"), Map.of("status", "PUBLISHED"), admin.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.approvedBy").value(admin.id()))
                .andExpect(jsonPath("$.approvedAt").exists());
        assertThat(jdbc.queryForMap("SELECT status, approved_by FROM problems WHERE id = ?", id))
                .containsEntry("status", "PUBLISHED")
                .containsEntry("approved_by", admin.id());

        // PUBLISHED: everyone sees it, with sample test cases only and without the editorial.
        JsonNode published = body(send(get("/api/problems/" + id), null, coder.token()).andExpect(status().isOk()));
        assertThat(published.get("sampleTestCases")).hasSize(1);
        assertThat(published.get("sampleTestCases").get(0).get("orderIndex").asInt()).isEqualTo(1);
        assertThat(published.has("editorial") && !published.get("editorial").isNull()).isFalse();
        send(get("/api/problems").param("keyword", slug).param("size", "100"), null, coder.token())
                .andExpect(jsonPath("$.content[*].id", hasItem((int) id)));

        send(patch("/api/admin/problems/" + id + "/status"), Map.of("status", "HIDDEN"), admin.token())
                .andExpect(status().isOk());
        expectHidden(id, slug);
        send(get("/api/problems/mine").param("status", "HIDDEN"), null, setter.token())
                .andExpect(jsonPath("$.content[*].id", hasItem((int) id)));

        send(patch("/api/admin/problems/" + id + "/status"), Map.of("status", "PUBLISHED"), admin.token())
                .andExpect(status().isOk());
        send(get("/api/problems/" + id), null, coder.token()).andExpect(status().isOk());
    }

    @Test
    void adminRejectsAReviewByHidingIt() throws Exception {
        String slug = unique("reject");
        long id = createProblem(slug);
        addTestCases(id);
        send(post("/api/problems/" + id + "/submit-review"), null, setter.token()).andExpect(status().isOk());

        send(patch("/api/admin/problems/" + id + "/status"), Map.of("status", "HIDDEN"), admin.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("HIDDEN"));

        expectHidden(id, slug);
        send(patch("/api/admin/problems/" + id + "/status"), Map.of("status", "ARCHIVED"), admin.token())
                .andExpect(status().isBadRequest());
        send(patch("/api/admin/problems/999999999/status"), Map.of("status", "HIDDEN"), admin.token())
                .andExpect(status().isNotFound());
    }

    /** Not visible to a coder (detail 404, absent from the list) but still to its setter and to admins. */
    private void expectHidden(long id, String slug) throws Exception {
        send(get("/api/problems/" + id), null, coder.token()).andExpect(status().isNotFound());
        send(get("/api/problems").param("keyword", slug).param("size", "100"), null, coder.token())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].id", not(hasItem((int) id))));
        send(get("/api/problems/" + id), null, setter.token()).andExpect(status().isOk());
        send(get("/api/problems/" + id), null, admin.token()).andExpect(status().isOk());
    }

    private long createProblem(String slug) throws Exception {
        return body(send(post("/api/problems"), problemBody(slug), setter.token())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.authorId").value(setter.id())))
                .get("id").asLong();
    }

    private void addTestCases(long id) throws Exception {
        send(post("/api/problems/" + id + "/testcases"),
                Map.of("testCases", List.of(testCase(1, true), testCase(2, false))), setter.token())
                .andExpect(status().isCreated());
    }
}
