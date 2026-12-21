package com.codearena.modules.contest.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

/** Reads the judged contest submissions of a participant straight from {@code submissions}. */
@Component
class ContestAttemptQuery {

    private final JdbcTemplate jdbc;

    ContestAttemptQuery(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Judged submissions made in {@code [from, to)}, oldest first. This window is what locks the scoring at
     * the end of the contest: a submission made after {@code to} can never count.
     */
    List<ContestAttempt> findJudged(long contestId, long userId, Instant from, Instant to) {
        return jdbc.query("""
                        SELECT problem_id, verdict, submitted_at FROM submissions
                        WHERE contest_id = ? AND user_id = ? AND status = 'COMPLETED'
                          AND submitted_at >= ? AND submitted_at < ?
                        ORDER BY submitted_at, id
                        """,
                (rs, row) -> new ContestAttempt(
                        rs.getLong("problem_id"),
                        rs.getString("verdict"),
                        rs.getObject("submitted_at", OffsetDateTime.class).toInstant()),
                contestId, userId, utc(from), utc(to));
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
