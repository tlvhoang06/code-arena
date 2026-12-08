package com.codearena.modules.match.queue.adapter;

import com.codearena.modules.match.queue.port.ProblemSelectorPort;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Optional;

/**
 * Placeholder for Task #18: picks the PUBLISHED problem whose {@code elo_difficulty} is closest to the
 * players' average ELO (uses {@code idx_problems_status_elo}). It does NOT exclude recently played
 * problems nor randomise. <b>Delete this class when the Task #18 selector bean is added</b>, otherwise
 * Spring will find two {@link ProblemSelectorPort} beans.
 */
@Component
public class PublishedProblemFallbackSelector implements ProblemSelectorPort {

    private final NamedParameterJdbcTemplate jdbc;

    public PublishedProblemFallbackSelector(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<Long> selectProblem(long playerAId, int playerAElo, long playerBId, int playerBElo) {
        int targetElo = (playerAElo + playerBElo) / 2;
        return jdbc.queryForList(
                "SELECT id FROM problems WHERE status = 'PUBLISHED' "
                        + "ORDER BY ABS(elo_difficulty - :target) ASC, id ASC LIMIT 1",
                Map.of("target", targetElo),
                Long.class
        ).stream().findFirst();
    }
}
