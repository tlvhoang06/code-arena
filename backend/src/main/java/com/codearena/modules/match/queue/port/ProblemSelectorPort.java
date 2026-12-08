package com.codearena.modules.match.queue.port;

import java.util.Optional;

/**
 * Chooses the problem of a freshly paired ranked match.
 *
 * <p>Task #18 (Adaptive Problem Selection, {@code modules/match/selector/}) provides the real
 * implementation; until then {@code PublishedProblemFallbackSelector} keeps the queue usable.
 */
public interface ProblemSelectorPort {

    /**
     * @return id of a PUBLISHED problem, or empty when none is available (the match is still
     *         created and the problem can be assigned later, at start time).
     */
    Optional<Long> selectProblem(long playerAId, int playerAElo, long playerBId, int playerBElo);
}
