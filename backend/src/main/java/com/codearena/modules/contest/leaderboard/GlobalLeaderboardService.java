package com.codearena.modules.contest.leaderboard;

import com.codearena.common.api.PageResponse;
import com.codearena.modules.contest.leaderboard.dto.GlobalLeaderboardItemResponse;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Global ELO leaderboard query service (Task #26, api-contract §8.6).
 * Reads directly from {@code users} via JDBC to avoid cross-module entity coupling.
 */
@Service
public class GlobalLeaderboardService {

    private static final String ELIGIBLE_FILTER = "WHERE role = 'CODER' AND is_locked = FALSE";

    private static final String COUNT_SQL = "SELECT COUNT(*) FROM users " + ELIGIBLE_FILTER;

    private static final String PAGE_SQL = """
            SELECT id, username, display_name, elo_rating, rank_title, wins_count, losses_count, draws_count
            FROM users
            %s
            ORDER BY elo_rating DESC, wins_count DESC, id ASC
            LIMIT :limit OFFSET :offset
            """.formatted(ELIGIBLE_FILTER);

    private final NamedParameterJdbcTemplate jdbc;

    public GlobalLeaderboardService(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public PageResponse<GlobalLeaderboardItemResponse> getGlobalLeaderboard(int page, int size) {
        // Validate page/size before counting so invalid queries fail fast.
        LeaderboardPaging.toPageable(page, size);
        Long total = jdbc.queryForObject(COUNT_SQL, Map.of(), Long.class);
        long totalElements = total != null ? total : 0L;

        return LeaderboardPaging.fetchPage(page, size, totalElements, (limit, offset) -> {
            AtomicLong rankCounter = new AtomicLong(offset + 1);
            return jdbc.query(
                    PAGE_SQL,
                    Map.of("limit", limit, "offset", offset),
                    (rs, rowNum) -> new GlobalLeaderboardItemResponse(
                            rankCounter.getAndIncrement(),
                            rs.getLong("id"),
                            rs.getString("username"),
                            rs.getString("display_name"),
                            rs.getInt("elo_rating"),
                            rs.getString("rank_title"),
                            rs.getInt("wins_count"),
                            rs.getInt("losses_count"),
                            rs.getInt("draws_count")
                    )
            );
        });
    }
}
