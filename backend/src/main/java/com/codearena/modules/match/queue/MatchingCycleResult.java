package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;

import java.util.List;
import java.util.Optional;

/**
 * What one pairing sweep ({@link MatchmakingEngine#pairPlayers()}) created.
 */
public record MatchingCycleResult(List<Match> createdMatches) {

    public static MatchingCycleResult empty() {
        return new MatchingCycleResult(List.of());
    }

    public Optional<Long> matchIdFor(long userId) {
        return createdMatches.stream()
                .filter(match -> match.involves(userId))
                .map(Match::getId)
                .findFirst();
    }
}
