package com.codearena.modules.match.selector.adapter;

import com.codearena.modules.match.selector.port.ProblemCandidate;
import com.codearena.modules.match.selector.port.ProblemCatalog;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * Temporary read-only adapter over {@code problems} while the problem module (Task #9) exposes no
 * internal service for it. It is the only place of the match module that reads {@code problems}; replace
 * it with a call to the problem module's public service when one exists.
 *
 * <p>The range filter on {@code (status, elo_difficulty)} is served by {@code idx_problems_status_elo}.
 */
@Component
public class JdbcProblemCatalog implements ProblemCatalog {

    private static final RowMapper<ProblemCandidate> ROW_MAPPER = (rs, rowNum) -> new ProblemCandidate(
            rs.getLong("id"),
            rs.getInt("elo_difficulty")
    );

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcProblemCatalog(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<ProblemCandidate> findPublishedInEloRange(int minElo, int maxElo) {
        if (minElo > maxElo) {
            return List.of();
        }
        return jdbc.query(
                "SELECT id, elo_difficulty FROM problems "
                        + "WHERE status = 'PUBLISHED' AND elo_difficulty BETWEEN :minElo AND :maxElo "
                        + "ORDER BY elo_difficulty ASC, id ASC",
                Map.of("minElo", minElo, "maxElo", maxElo),
                ROW_MAPPER
        );
    }
}
