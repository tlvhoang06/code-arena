package com.codearena.db;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import java.util.List;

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

    @Test
    void flywayAppliesV1AndV2AndEnforcesCoreConstraints() {
        DriverManagerDataSource dataSource = new DriverManagerDataSource(
                "jdbc:h2:mem:flyway_schema_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
                "sa",
                ""
        );

        Flyway flyway = Flyway.configure()
                .dataSource(dataSource)
                .locations("classpath:db/migration")
                .load();

        var result = flyway.migrate();
        assertThat(result.migrationsExecuted).isGreaterThanOrEqualTo(2);

        JdbcTemplate jdbc = new JdbcTemplate(dataSource);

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
}

