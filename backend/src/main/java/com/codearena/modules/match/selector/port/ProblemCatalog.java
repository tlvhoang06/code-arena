package com.codearena.modules.match.selector.port;

import java.util.List;

/**
 * Read-only access to the problem bank owned by the problem module. The match module depends on this
 * port instead of the problem module's entity/repository (modular monolith boundary).
 */
public interface ProblemCatalog {

    /**
     * @return PUBLISHED problems whose {@code elo_difficulty} lies in {@code [minElo, maxElo]} (bounds
     *         included), in no particular order
     */
    List<ProblemCandidate> findPublishedInEloRange(int minElo, int maxElo);
}
