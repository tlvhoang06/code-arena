package com.codearena.modules.contest.leaderboard;

import com.codearena.modules.contest.leaderboard.dto.ContestLeaderboardItemResponse;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Read-only JDBC queries over {@code contests} and {@code contest_participants} ordered by
 * {@code total_score DESC, penalty_minutes ASC} (index {@code idx_contest_participants_leaderboard}).
 */
@Component
class ContestLeaderboardQuery {

    private static final String CONTEST_EXISTS_SQL =
            "SELECT EXISTS(SELECT 1 FROM contests WHERE id = :contestId)";

    private static final String COUNT_PARTICIPANTS_SQL =
            "SELECT COUNT(*) FROM contest_participants WHERE contest_id = :contestId";

    private static final String STANDINGS_ORDER =
            "ORDER BY cp.total_score DESC, cp.penalty_minutes ASC, cp.last_accepted_at ASC NULLS LAST, cp.user_id ASC";

    private static final String PAGE_SQL = """
            SELECT cp.user_id, u.username, u.display_name,
                   cp.total_score, cp.penalty_minutes, cp.solved_count, cp.last_accepted_at
            FROM contest_participants cp
            JOIN users u ON u.id = cp.user_id
            WHERE cp.contest_id = :contestId
            """ + STANDINGS_ORDER + "\nLIMIT :limit OFFSET :offset";

    private static final String PARTICIPANT_STANDING_SQL = """
            SELECT ranked.rank_pos, ranked.user_id, ranked.username, ranked.display_name,
                   ranked.total_score, ranked.penalty_minutes, ranked.solved_count, ranked.last_accepted_at
            FROM (
                SELECT ROW_NUMBER() OVER (%s) AS rank_pos,
                       cp.user_id, u.username, u.display_name,
                       cp.total_score, cp.penalty_minutes, cp.solved_count, cp.last_accepted_at
                FROM contest_participants cp
                JOIN users u ON u.id = cp.user_id
                WHERE cp.contest_id = :contestId
            ) ranked
            WHERE ranked.user_id = :userId
            """.formatted(STANDINGS_ORDER);

    private final NamedParameterJdbcTemplate jdbc;

    ContestLeaderboardQuery(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    boolean contestExists(long contestId) {
        Boolean exists = jdbc.queryForObject(CONTEST_EXISTS_SQL, Map.of("contestId", contestId), Boolean.class);
        return Boolean.TRUE.equals(exists);
    }

    long countParticipants(long contestId) {
        Long count = jdbc.queryForObject(COUNT_PARTICIPANTS_SQL, Map.of("contestId", contestId), Long.class);
        return count != null ? count : 0L;
    }

    List<ContestLeaderboardItemResponse> findStandings(long contestId, int limit, long offset) {
        AtomicLong rankCounter = new AtomicLong(offset + 1);
        return jdbc.query(
                PAGE_SQL,
                Map.of("contestId", contestId, "limit", limit, "offset", offset),
                (rs, rowNum) -> mapRow(rs, rankCounter.getAndIncrement())
        );
    }

    Optional<ContestLeaderboardItemResponse> findParticipantStanding(long contestId, long userId) {
        return jdbc.query(
                PARTICIPANT_STANDING_SQL,
                Map.of("contestId", contestId, "userId", userId),
                (rs, rowNum) -> mapRow(rs, rs.getLong("rank_pos"))
        ).stream().findFirst();
    }

    static ContestLeaderboardItemResponse mapRow(ResultSet rs, long rank) throws SQLException {
        return new ContestLeaderboardItemResponse(
                rank,
                rs.getLong("user_id"),
                rs.getString("username"),
                rs.getString("display_name"),
                rs.getInt("total_score"),
                rs.getInt("penalty_minutes"),
                rs.getInt("solved_count"),
                instant(rs, "last_accepted_at")
        );
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }
}
