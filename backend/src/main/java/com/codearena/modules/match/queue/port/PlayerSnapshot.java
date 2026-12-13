package com.codearena.modules.match.queue.port;

/**
 * Minimal public view of a user needed by the match module.
 */
public record PlayerSnapshot(Long id, String displayName, Integer eloRating) {
}
