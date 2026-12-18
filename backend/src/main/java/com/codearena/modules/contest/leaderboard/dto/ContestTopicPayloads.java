package com.codearena.modules.contest.leaderboard.dto;

import java.util.List;

/**
 * STOMP {@code /topic/contest/{contestId}} event constants and {@code data} payloads (api-contract §9.4).
 */
public final class ContestTopicPayloads {

    public static final String CONTEST_LEADERBOARD_UPDATED = "CONTEST_LEADERBOARD_UPDATED";
    public static final int DEFAULT_TOP_N = 10;

    private ContestTopicPayloads() {
    }

    public record ContestLeaderboardUpdated(
            Long contestId,
            UpdatedEntry updatedEntry,
            int topN,
            List<TopEntry> topEntries,
            long totalParticipants,
            boolean shouldRefetch
    ) {
    }

    public record UpdatedEntry(
            Long userId,
            String username,
            int totalScore,
            int penaltyMinutes,
            int solvedCount,
            long rank,
            Integer previousRank
    ) {
        public static UpdatedEntry from(ContestLeaderboardItemResponse item, Integer previousRank) {
            return new UpdatedEntry(
                    item.userId(),
                    item.username(),
                    item.totalScore(),
                    item.penaltyMinutes(),
                    item.solvedCount(),
                    item.rank(),
                    previousRank
            );
        }
    }

    public record TopEntry(
            Long userId,
            String username,
            int totalScore,
            int penaltyMinutes,
            int solvedCount,
            long rank
    ) {
        public static TopEntry from(ContestLeaderboardItemResponse item) {
            return new TopEntry(
                    item.userId(),
                    item.username(),
                    item.totalScore(),
                    item.penaltyMinutes(),
                    item.solvedCount(),
                    item.rank()
            );
        }
    }
}
