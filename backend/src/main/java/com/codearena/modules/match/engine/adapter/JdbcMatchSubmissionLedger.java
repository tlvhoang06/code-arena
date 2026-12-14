package com.codearena.modules.match.engine.adapter;

import com.codearena.modules.match.engine.port.MatchSubmissionLedger;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord.JudgeState;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Temporary read-only adapter over {@code submissions} while the submission module (Task #10) exposes no
 * internal query service. It reads only the judging state ({@code status}, {@code verdict},
 * {@code submitted_at}, {@code judged_at}), never {@code source_code}, and never writes. Replace it with a
 * call to the submission module's public service when one exists.
 *
 * <p>The filter on {@code match_id} ordered by {@code submitted_at} is served by
 * {@code idx_submissions_match (match_id, submitted_at ASC)}.
 */
@Component
public class JdbcMatchSubmissionLedger implements MatchSubmissionLedger {

    private static final String SELECT = "SELECT id, match_id, user_id, status, verdict, submitted_at, judged_at "
            + "FROM submissions ";

    private static final RowMapper<MatchSubmissionRecord> ROW_MAPPER = JdbcMatchSubmissionLedger::mapRow;

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcMatchSubmissionLedger(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public List<MatchSubmissionRecord> findByMatch(long matchId) {
        return jdbc.query(
                SELECT + "WHERE match_id = :matchId ORDER BY submitted_at ASC, id ASC",
                Map.of("matchId", matchId),
                ROW_MAPPER
        );
    }

    @Override
    public Map<Long, List<MatchSubmissionRecord>> findByMatches(Collection<Long> matchIds) {
        if (matchIds.isEmpty()) {
            return Map.of();
        }
        return jdbc.query(
                        SELECT + "WHERE match_id IN (:matchIds) ORDER BY match_id ASC, submitted_at ASC, id ASC",
                        Map.of("matchIds", matchIds),
                        ROW_MAPPER
                ).stream()
                .collect(Collectors.groupingBy(MatchSubmissionRecord::matchId, LinkedHashMap::new, Collectors.toList()));
    }

    private static MatchSubmissionRecord mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new MatchSubmissionRecord(
                rs.getLong("id"),
                rs.getLong("match_id"),
                rs.getLong("user_id"),
                instant(rs, "submitted_at"),
                JudgeState.valueOf(rs.getString("status")),
                "ACCEPTED".equals(rs.getString("verdict")),
                instant(rs, "judged_at")
        );
    }

    private static Instant instant(ResultSet rs, String column) throws SQLException {
        OffsetDateTime value = rs.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }
}
