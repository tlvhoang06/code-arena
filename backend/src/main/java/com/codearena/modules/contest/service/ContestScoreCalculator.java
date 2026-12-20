package com.codearena.modules.contest.service;

import com.codearena.modules.contest.domain.ContestScore;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * ICPC-style scoring, recomputed from all the attempts each time so it does not matter in which order
 * verdicts arrive or whether one is reported twice.
 *
 * <ul>
 *   <li>A problem is solved by its first ACCEPTED attempt: {@code max_points} are added once.</li>
 *   <li>Its penalty is the whole minutes from the contest start to that attempt, plus
 *       {@value #REJECTED_ATTEMPT_PENALTY_MINUTES} minutes for each earlier rejected attempt on it.</li>
 *   <li>Compilation errors and system errors are not the participant's fault: they cost nothing.
 *       Attempts on a problem never solved cost nothing either.</li>
 *   <li>{@code lastAcceptedAt} is the time of the latest first-AC, used to break ties.</li>
 * </ul>
 */
final class ContestScoreCalculator {

    static final int REJECTED_ATTEMPT_PENALTY_MINUTES = 20;

    private static final String ACCEPTED = "ACCEPTED";
    private static final Set<String> PENALIZED_VERDICTS = Set.of(
            "WRONG_ANSWER", "TIME_LIMIT_EXCEEDED", "MEMORY_LIMIT_EXCEEDED", "RUNTIME_ERROR", "OUTPUT_LIMIT_EXCEEDED");

    private ContestScoreCalculator() {
    }

    /**
     * @param maxPoints problem id → points of the contest's problems; attempts on other problems are ignored
     * @param attempts  attempts made during the contest, oldest first
     */
    static ContestScore calculate(Instant contestStart, Map<Long, Integer> maxPoints, List<ContestAttempt> attempts) {
        Map<Long, Integer> rejectedBefore = new HashMap<>();
        Set<Long> solved = new HashSet<>();
        int totalScore = 0;
        long penaltyMinutes = 0;
        Instant lastAcceptedAt = null;

        for (ContestAttempt attempt : attempts) {
            Integer points = maxPoints.get(attempt.problemId());
            if (points == null || solved.contains(attempt.problemId())) {
                continue;
            }
            if (ACCEPTED.equals(attempt.verdict())) {
                solved.add(attempt.problemId());
                totalScore += points;
                long minutes = Math.max(0, Duration.between(contestStart, attempt.submittedAt()).toMinutes());
                penaltyMinutes += minutes
                        + (long) REJECTED_ATTEMPT_PENALTY_MINUTES * rejectedBefore.getOrDefault(attempt.problemId(), 0);
                if (lastAcceptedAt == null || attempt.submittedAt().isAfter(lastAcceptedAt)) {
                    lastAcceptedAt = attempt.submittedAt();
                }
            } else if (PENALIZED_VERDICTS.contains(attempt.verdict())) {
                rejectedBefore.merge(attempt.problemId(), 1, Integer::sum);
            }
        }
        return new ContestScore(totalScore, Math.toIntExact(penaltyMinutes), solved.size(), lastAcceptedAt);
    }
}
