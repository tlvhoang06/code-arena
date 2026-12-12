package com.codearena.modules.user;

import com.codearena.modules.user.dto.RecentMatchSummary;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Reads finished match summaries for {@code GET /api/users/{id}/profile} directly from
 * {@code matches} and {@code users} without coupling {@code modules.user} to future match entities.
 */
@Repository
public class UserRecentMatchQuery {

    private static final int DEFAULT_RECENT_LIMIT = 10;

    private static final String TABLE_EXISTS_SQL = """
            SELECT COUNT(*)
            FROM information_schema.tables
            WHERE LOWER(table_schema) = LOWER(CURRENT_SCHEMA())
              AND LOWER(table_name) = 'matches'
            """;

    private static final String RECENT_MATCHES_SQL = """
            SELECT m.id,
                   m.mode,
                   m.is_ranked,
                   m.player_a_id,
                   m.player_b_id,
                   ua.display_name AS player_a_name,
                   ub.display_name AS player_b_name,
                   m.player_a_elo_before,
                   m.player_a_elo_after,
                   m.player_b_elo_before,
                   m.player_b_elo_after,
                   m.outcome,
                   m.ended_at,
                   m.created_at
            FROM matches m
            JOIN users ua ON ua.id = m.player_a_id
            JOIN users ub ON ub.id = m.player_b_id
            WHERE m.status = 'FINISHED'
              AND (m.player_a_id = ? OR m.player_b_id = ?)
            ORDER BY COALESCE(m.ended_at, m.created_at) DESC, m.id DESC
            LIMIT ?
            """;

    private final JdbcTemplate jdbcTemplate;

    public UserRecentMatchQuery(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public List<RecentMatchSummary> findRecentMatches(Long userId) {
        if (!matchesTableExists()) {
            return List.of();
        }
        return jdbcTemplate.query(
                RECENT_MATCHES_SQL,
                (rs, rowNum) -> mapRow(userId, rs),
                userId,
                userId,
                DEFAULT_RECENT_LIMIT
        );
    }

    private boolean matchesTableExists() {
        Integer count = jdbcTemplate.queryForObject(TABLE_EXISTS_SQL, Integer.class);
        return count != null && count > 0;
    }

    private static RecentMatchSummary mapRow(Long viewerId, ResultSet rs) throws SQLException {
        long matchId = rs.getLong("id");
        String mode = rs.getString("mode");
        boolean isRanked = rs.getBoolean("is_ranked");
        long playerAId = rs.getLong("player_a_id");
        long playerBId = rs.getLong("player_b_id");
        boolean viewerIsPlayerA = viewerId.equals(playerAId);

        long opponentId = viewerIsPlayerA ? playerBId : playerAId;
        String opponentDisplayName = viewerIsPlayerA
                ? rs.getString("player_b_name")
                : rs.getString("player_a_name");

        String outcome = rs.getString("outcome");
        String result = resolveResult(viewerIsPlayerA, outcome);

        Integer eloBefore = viewerIsPlayerA
                ? getNullableInt(rs, "player_a_elo_before")
                : getNullableInt(rs, "player_b_elo_before");
        Integer eloAfter = viewerIsPlayerA
                ? getNullableInt(rs, "player_a_elo_after")
                : getNullableInt(rs, "player_b_elo_after");
        Integer eloDelta = resolveEloDelta(isRanked, eloBefore, eloAfter);

        Timestamp endedTs = rs.getTimestamp("ended_at");
        if (endedTs == null) {
            endedTs = rs.getTimestamp("created_at");
        }
        Instant endedAt = endedTs != null ? endedTs.toInstant() : null;

        return new RecentMatchSummary(
                matchId,
                mode,
                opponentId,
                opponentDisplayName,
                outcome,
                result,
                eloDelta,
                endedAt
        );
    }

    static String resolveResult(boolean viewerIsPlayerA, String outcome) {
        if (outcome == null || "DRAW".equals(outcome)) {
            return "DRAW";
        }
        boolean playerAWon = "PLAYER_A_WIN".equals(outcome) || "FORFEIT_B".equals(outcome);
        boolean playerBWon = "PLAYER_B_WIN".equals(outcome) || "FORFEIT_A".equals(outcome);
        if (!playerAWon && !playerBWon) {
            return "DRAW";
        }
        boolean viewerWon = viewerIsPlayerA ? playerAWon : playerBWon;
        return viewerWon ? "WIN" : "LOSS";
    }

    static Integer resolveEloDelta(boolean isRanked, Integer eloBefore, Integer eloAfter) {
        if (!isRanked || eloBefore == null || eloAfter == null) {
            return null;
        }
        return eloAfter - eloBefore;
    }

    private static Integer getNullableInt(ResultSet rs, String column) throws SQLException {
        int value = rs.getInt(column);
        return rs.wasNull() ? null : value;
    }
}
