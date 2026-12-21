package com.codearena.modules.contest.domain;

import java.time.Instant;

/** Score of one participant, as stored in {@code contest_participants}. */
public record ContestScore(int totalScore, int penaltyMinutes, int solvedCount, Instant lastAcceptedAt) {

    public static final ContestScore ZERO = new ContestScore(0, 0, 0, null);
}
