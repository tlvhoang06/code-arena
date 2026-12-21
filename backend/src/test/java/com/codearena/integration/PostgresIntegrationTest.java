package com.codearena.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Base of the Controller → Service → PostgreSQL integration tests.
 *
 * <p>One {@code postgres:15-alpine} container (the image of {@code docker-compose.yml}) is started once for the
 * whole test run and shared by every subclass, so they also share one Spring context. The application starts
 * with its real configuration ({@code application.yml}, no {@code test} profile): Flyway runs the migrations and
 * the seed, Hibernate validates the entities against them, and every request goes through the real JWT filter.
 * Without Docker these tests are skipped instead of failing.
 *
 * <p>Tests share the database, so each one creates its own users and problems with unique names
 * ({@link #unique}) and never changes seed rows.
 */
@SpringBootTest(properties = {
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false",
        "app.room.scheduler.enabled=false",
        "app.contest.scheduler.enabled=false"
})
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
public abstract class PostgresIntegrationTest {

    /** Password of every seeded demo account ({@code R__01_seed_demo_users.sql}). */
    protected static final String SEED_PASSWORD = "CodeArena123";
    protected static final String TEST_PASSWORD = "Password123";

    @ServiceConnection
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>(DockerImageName.parse("postgres:15-alpine"));

    static {
        // Started by hand (not @Container) so it lives for the whole run; Testcontainers removes it at JVM exit.
        POSTGRES.start();
    }

    @Autowired
    protected MockMvc mvc;
    @Autowired
    protected JdbcTemplate jdbc;
    @Autowired
    protected ObjectMapper json;

    /** A fresh user registered through the API, with the given role set in the database as the seed does. */
    protected TestUser newUser(String role) throws Exception {
        String username = unique("it");
        JsonNode registered = body(send(post("/api/auth/register"), Map.of(
                "username", username,
                "email", username + "@it.codearena.dev",
                "password", TEST_PASSWORD,
                "displayName", "IT " + username), null)
                .andExpect(status().isCreated()));
        long id = registered.get("id").asLong();
        if (!"CODER".equals(role)) {
            // The API has no endpoint to grant roles (api-contract §1.3); seed data and admins use SQL.
            jdbc.update("UPDATE users SET role = ? WHERE id = ?", role, id);
        }
        return new TestUser(id, username, login(username, TEST_PASSWORD));
    }

    /** A seeded account, e.g. {@code admin_1}. */
    protected TestUser seedUser(String username) throws Exception {
        long id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
        return new TestUser(id, username, login(username, SEED_PASSWORD));
    }

    protected String login(String username, String password) throws Exception {
        return body(send(post("/api/auth/login"), Map.of("username", username, "password", password), null)
                .andExpect(status().isOk()))
                .get("accessToken").asText();
    }

    /** Sends {@code body} as JSON (if not null) with {@code Authorization: Bearer token} (if not null). */
    protected ResultActions send(MockHttpServletRequestBuilder request, Object body, String token) throws Exception {
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        if (token != null) {
            request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return mvc.perform(request);
    }

    protected JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString());
    }

    /** A valid {@code POST/PUT /api/problems} body. */
    protected static Map<String, Object> problemBody(String slug) {
        Map<String, Object> body = new HashMap<>();
        body.put("slug", slug);
        body.put("title", "Title " + slug);
        body.put("description", "Cho hai so a va b, in ra a + b.");
        body.put("inputFormat", "a b");
        body.put("outputFormat", "a + b");
        body.put("sampleInput", "1 2");
        body.put("sampleOutput", "3");
        body.put("editorial", "Cong hai so.");
        body.put("difficulty", "EASY");
        body.put("eloDifficulty", 900);
        body.put("tags", "math");
        body.put("timeLimitMs", 1000);
        body.put("memoryLimitMb", 256);
        return body;
    }

    protected static Map<String, Object> testCase(int orderIndex, boolean sample) {
        Map<String, Object> testCase = new HashMap<>();
        testCase.put("orderIndex", orderIndex);
        testCase.put("inputData", orderIndex + " " + orderIndex);
        testCase.put("expectedOutput", String.valueOf(orderIndex * 2));
        testCase.put("isSample", sample);
        testCase.put("points", 10);
        return testCase;
    }

    /** Lowercase, so it is also a valid slug. */
    protected static String unique(String prefix) {
        return prefix + "-" + UUID.randomUUID().toString().substring(0, 8);
    }

    protected record TestUser(long id, String username, String token) {
    }
}
