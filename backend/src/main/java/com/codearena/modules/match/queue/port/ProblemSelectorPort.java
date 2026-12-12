package com.codearena.modules.match.queue.port;

import java.util.Optional;

/**
 * Chooses the problem of a 1vs1 match (ranked queue, private room).
 *
 * <p>Implemented by {@code selector.AdaptiveProblemSelector} (Task #18, Adaptive Problem Selection): a
 * PUBLISHED problem near the players' average ELO, never one of the problems of their recent matches.
 */
public interface ProblemSelectorPort {

    /**
     * @return id of a PUBLISHED problem, or empty when no eligible problem is available (the match is
     *         still created and the problem can be assigned later, at start time). Never a problem that
     *         the selection rules exclude.
     */
    Optional<Long> selectProblem(long playerAId, int playerAElo, long playerBId, int playerBElo);
}
