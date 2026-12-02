package com.codearena.db;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FlywayMigrationTest {

    private static final List<String> EXPECTED_TABLES = List.of(
            "users",
            "problems",
            "test_cases",
            "contests",
            "contest_problems",
            "contest_participants",
            "private_rooms",
            "private_room_kicked_users",
            "matches",
            "match_turns",
            "submissions",
            "matchmaking_queue",
            "elo_history"
    );

    private JdbcTemplate migrateFreshSchema(String dbName) {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                "jdbc:h2:mem:" + dbName + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
                "sa",
                ""
        );

        Flyway flyway = Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration", "classpath:db/seed")
                .load();

        var result = flyway.migrate();
        assertThat(result.migrationsExecuted).isGreaterThanOrEqualTo(5);
        return new JdbcTemplate(dataSource);
    }

    @Test
    void flywayAppliesMigrationsAndEnforcesCoreConstraints() {
        JdbcTemplate jdbc = migrateFreshSchema("flyway_schema_test");

        List<String> existingTables = jdbc.queryForList(
                "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'",
                String.class
        );
        assertThat(existingTables).containsAll(EXPECTED_TABLES);

        // Insert two users and verify match + ELO idempotency unique constraint (NFR-06)
        jdbc.update(
                "INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)",
                "test_match_a", "test_match_a@codearena.dev", "$2a$10$hashA", "Test Match A"
        );
        jdbc.update(
                "INSERT INTO users (username, email, password_hash, display_name) VALUES (?, ?, ?, ?)",
                "test_match_b", "test_match_b@codearena.dev", "$2a$10$hashB", "Test Match B"
        );

        Long userAId = jdbc.queryForObject("SELECT id FROM users WHERE username = 'test_match_a'", Long.class);
        Long userBId = jdbc.queryForObject("SELECT id FROM users WHERE username = 'test_match_b'", Long.class);

        jdbc.update(
                "INSERT INTO matches (mode, status, player_a_id, player_b_id, player_a_elo_before, player_b_elo_before) "
                        + "VALUES ('SOLO_RANKED', 'FINISHED', ?, ?, 1200, 1200)",
                userAId, userBId
        );
        Long matchId = jdbc.queryForObject("SELECT MAX(id) FROM matches", Long.class);

        jdbc.update(
                "INSERT INTO elo_history (user_id, match_id, elo_before, elo_after, elo_delta) VALUES (?, ?, 1200, 1216, 16)",
                userAId, matchId
        );

        // Duplicate ELO application for same user and match must fail at DB level
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO elo_history (user_id, match_id, elo_before, elo_after, elo_delta) VALUES (?, ?, 1216, 1232, 16)",
                userAId, matchId
        )).isInstanceOf(DataIntegrityViolationException.class);

        // Host cannot join their own private room (U002 A4)
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO private_rooms (room_code, host_id, guest_id) VALUES ('ABC123', ?, ?)",
                userAId, userAId
        )).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void seedDataIncludesAllRolesEloRangeAndPublicHiddenTestCases() {
        JdbcTemplate jdbc = migrateFreshSchema("flyway_seed_verify");

        List<String> roles = jdbc.queryForList("SELECT DISTINCT role FROM users", String.class);
        assertThat(roles).containsExactlyInAnyOrder("CODER", "SETTER", "ORGANIZER", "ADMIN");

        Integer lockedCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM users WHERE is_locked = TRUE", Integer.class);
        assertThat(lockedCount).isGreaterThanOrEqualTo(1);

        BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(10);
        List<String> hashes = jdbc.queryForList(
                "SELECT password_hash FROM users WHERE email LIKE '%@codearena.dev'", String.class);
        assertThat(hashes).hasSize(7).allSatisfy(hash ->
                assertThat(encoder.matches("CodeArena123", hash)).isTrue()
        );

        Integer publishedCount = jdbc.queryForObject(
                "SELECT COUNT(*) FROM problems WHERE status = 'PUBLISHED'", Integer.class);
        assertThat(publishedCount).isGreaterThanOrEqualTo(15);

        Map<String, Object> eloRange = jdbc.queryForMap(
                "SELECT MIN(elo_difficulty) AS min_elo, MAX(elo_difficulty) AS max_elo FROM problems WHERE status = 'PUBLISHED'");
        assertThat(((Number) eloRange.get("min_elo")).intValue()).isLessThanOrEqualTo(800);
        assertThat(((Number) eloRange.get("max_elo")).intValue()).isGreaterThanOrEqualTo(2000);

        List<Map<String, Object>> problemTestStats = jdbc.queryForList(
                "SELECT p.slug, "
                        + "SUM(CASE WHEN tc.is_sample = TRUE THEN 1 ELSE 0 END) AS sample_cnt, "
                        + "SUM(CASE WHEN tc.is_sample = FALSE THEN 1 ELSE 0 END) AS hidden_cnt "
                        + "FROM problems p LEFT JOIN test_cases tc ON p.id = tc.problem_id "
                        + "GROUP BY p.id, p.slug"
        );
        assertThat(problemTestStats).hasSizeGreaterThanOrEqualTo(17);
        assertThat(problemTestStats).allSatisfy(row -> {
            assertThat(((Number) row.get("sample_cnt")).intValue())
                    .as("sample test cases for %s", row.get("slug")).isGreaterThanOrEqualTo(1);
            assertThat(((Number) row.get("hidden_cnt")).intValue())
                    .as("hidden test cases for %s", row.get("slug")).isGreaterThanOrEqualTo(2);
        });
    }
}
