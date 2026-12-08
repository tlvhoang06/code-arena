package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;

import java.util.List;
import java.util.Optional;

/**
 * What one matching sweep did: matches created and entries expired.
 */
public record MatchingCycleResult(List<Match> createdMatches, List<MatchmakingQueueEntry> expiredEntries) {

    public static MatchingCycleResult empty() {
        return new MatchingCycleResult(List.of(), List.of());
    }

    public Optional<Long> matchIdFor(long userId) {
        return createdMatches.stream()
                .filter(match -> match.involves(userId))
                .map(Match::getId)
                .findFirst();
    }
}
