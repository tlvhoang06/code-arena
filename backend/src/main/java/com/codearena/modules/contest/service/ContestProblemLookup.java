package com.codearena.modules.contest.service;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/** Read-only view of the {@code problems} table, the only thing the contest module needs from it. */
@Component
class ContestProblemLookup {

    private final JdbcTemplate jdbc;

    ContestProblemLookup(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Titles of the given problems that exist and are PUBLISHED (only those can be submitted to). */
    Map<Long, String> findPublishedTitles(Collection<Long> problemIds) {
        return titles(problemIds, " AND status = 'PUBLISHED'");
    }

    /** Titles of the given problems that exist, whatever their status. */
    Map<Long, String> findTitles(Collection<Long> problemIds) {
        return titles(problemIds, "");
    }

    private Map<Long, String> titles(Collection<Long> problemIds, String condition) {
        if (problemIds.isEmpty()) {
            return Map.of();
        }
        String placeholders = String.join(",", Collections.nCopies(problemIds.size(), "?"));
        Map<Long, String> titles = new HashMap<>();
        jdbc.query("SELECT id, title FROM problems WHERE id IN (" + placeholders + ")" + condition,
                rs -> {
                    titles.put(rs.getLong("id"), rs.getString("title"));
                },
                problemIds.toArray());
        return titles;
    }
}
