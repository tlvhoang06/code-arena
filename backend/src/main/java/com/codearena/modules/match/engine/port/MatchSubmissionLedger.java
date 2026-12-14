package com.codearena.modules.match.engine.port;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Read-only view of the submissions made inside matches. The submissions belong to the submission module
 * (Task #10); the match engine only reads their judging state to decide the result (GĐ-02) and never
 * judges anything itself.
 */
public interface MatchSubmissionLedger {

    /** Submissions of one match (both players), ordered by {@code submitted_at ASC, id ASC}. */
    List<MatchSubmissionRecord> findByMatch(long matchId);

    /**
     * Submissions of several matches in one round trip, grouped by match id; each list is ordered like
     * {@link #findByMatch}. Matches without submissions may be absent from the map.
     */
    Map<Long, List<MatchSubmissionRecord>> findByMatches(Collection<Long> matchIds);
}
