package com.codearena.modules.match.elo.adapter;

import com.codearena.modules.match.elo.port.PlayerRatingStore;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Temporary SQL adapter over {@code users} for the ELO settlement, while the user module exposes no service
 * to update ratings. Touches only {@code elo_rating}, the three counters and {@code updated_at}.
 *
 * <p><b>Why lock and why relative counters.</b> {@link #lockRatings} reads the ratings with
 * {@code SELECT ... FOR UPDATE}, so the new rating is computed from the value actually stored and no other
 * writer can change it before this transaction commits. Counters are incremented in SQL
 * ({@code wins_count = wins_count + 1}) rather than written back from a value read earlier, so they can never
 * lose an increment either.
 *
 * <p>Runs on the connection of the current JPA transaction ({@code JpaTransactionManager} exposes it to JDBC),
 * so these updates commit or roll back together with the {@code matches} and {@code elo_history} changes.
 */
@Component
public class JdbcPlayerRatingStore implements PlayerRatingStore {

    // ORDER BY id: rows are locked in ascending id order, the same order for every settlement.
    private static final String LOCK_SQL =
            "SELECT id, elo_rating FROM users WHERE id IN (:ids) ORDER BY id FOR UPDATE";

    private static final String UPDATE_SQL = """
            UPDATE users
               SET elo_rating = :elo,
                   wins_count = wins_count + :win,
                   losses_count = losses_count + :loss,
                   draws_count = draws_count + :draw,
                   updated_at = :updatedAt
             WHERE id = :id
            """;

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcPlayerRatingStore(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public PlayerRatings lockRatings(long playerAId, long playerBId) {
        Map<Long, Integer> ratings = new HashMap<>();
        jdbc.query(LOCK_SQL, Map.of("ids", List.of(playerAId, playerBId)),
                rs -> {
                    ratings.put(rs.getLong("id"), rs.getInt("elo_rating"));
                });
        return new PlayerRatings(ratingOf(ratings, playerAId), ratingOf(ratings, playerBId));
    }

    @Override
    public void applyResult(long userId, int newRating, GameResult result, Instant updatedAt) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("id", userId)
                .addValue("elo", newRating)
                .addValue("win", result == GameResult.WIN ? 1 : 0)
                .addValue("loss", result == GameResult.LOSS ? 1 : 0)
                .addValue("draw", result == GameResult.DRAW ? 1 : 0)
                .addValue("updatedAt", OffsetDateTime.ofInstant(updatedAt, ZoneOffset.UTC));
        if (jdbc.update(UPDATE_SQL, params) != 1) {
            throw new IllegalStateException("Player " + userId + " not found; cannot apply ELO");
        }
    }

    private static int ratingOf(Map<Long, Integer> ratings, long userId) {
        Integer rating = ratings.get(userId);
        if (rating == null) {
            throw new IllegalStateException("Player " + userId + " not found; cannot apply ELO");
        }
        return rating;
    }
}
