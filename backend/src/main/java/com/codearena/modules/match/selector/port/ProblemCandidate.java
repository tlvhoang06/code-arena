package com.codearena.modules.match.selector.port;

/**
 * Minimal view of a PUBLISHED problem needed to choose the problem of a match.
 */
public record ProblemCandidate(long id, int eloDifficulty) {
}
