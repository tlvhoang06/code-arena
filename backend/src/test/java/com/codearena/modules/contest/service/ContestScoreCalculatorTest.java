package com.codearena.modules.contest.service;

import com.codearena.modules.contest.domain.ContestScore;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** The scoring rules of {@link ContestScoreCalculator}, one rule per test. */
class ContestScoreCalculatorTest {

    private static final Instant START = Instant.parse("2026-12-01T14:00:00Z");
    private static final Map<Long, Integer> POINTS = Map.of(1L, 100, 2L, 200);

    @Test
    void scoresNothingWithoutAnAcceptedAttempt() {
        ContestScore score = ContestScoreCalculator.calculate(START, POINTS, List.of(
                attempt(1, "WRONG_ANSWER", 5), attempt(2, "TIME_LIMIT_EXCEEDED", 9)));

        assertThat(score).isEqualTo(ContestScore.ZERO);
    }

    @Test
    void addsPointsAndMinutesSinceStartForEachSolvedProblem() {
        ContestScore score = ContestScoreCalculator.calculate(START, POINTS, List.of(
                attempt(1, "ACCEPTED", 12), attempt(2, "ACCEPTED", 30)));

        assertThat(score.totalScore()).isEqualTo(300);
        assertThat(score.solvedCount()).isEqualTo(2);
        assertThat(score.penaltyMinutes()).isEqualTo(12 + 30);
        assertThat(score.lastAcceptedAt()).isEqualTo(START.plusSeconds(30 * 60));
    }

    @Test
    void chargesTwentyMinutesPerRejectedAttemptBeforeTheFirstAccept() {
        ContestScore score = ContestScoreCalculator.calculate(START, POINTS, List.of(
                attempt(1, "WRONG_ANSWER", 3),
                attempt(1, "RUNTIME_ERROR", 6),
                attempt(1, "ACCEPTED", 10)));

        assertThat(score.penaltyMinutes()).isEqualTo(10 + 2 * 20);
    }

    @Test
    void compilationErrorsCostNothing() {
        ContestScore score = ContestScoreCalculator.calculate(START, POINTS, List.of(
                attempt(1, "COMPILATION_ERROR", 3), attempt(1, "ACCEPTED", 10)));

        assertThat(score.penaltyMinutes()).isEqualTo(10);
    }

    @Test
    void countsOnlyTheFirstAcceptAndIgnoresLaterAttempts() {
        ContestScore score = ContestScoreCalculator.calculate(START, POINTS, List.of(
                attempt(1, "ACCEPTED", 10), attempt(1, "WRONG_ANSWER", 15), attempt(1, "ACCEPTED", 20)));

        assertThat(score.totalScore()).isEqualTo(100);
        assertThat(score.solvedCount()).isEqualTo(1);
        assertThat(score.penaltyMinutes()).isEqualTo(10);
        assertThat(score.lastAcceptedAt()).isEqualTo(START.plusSeconds(10 * 60));
    }

    @Test
    void ignoresProblemsThatAreNotPartOfTheContest() {
        ContestScore score = ContestScoreCalculator.calculate(START, POINTS, List.of(attempt(99, "ACCEPTED", 5)));

        assertThat(score).isEqualTo(ContestScore.ZERO);
    }

    @Test
    void roundsPartialMinutesDown() {
        ContestScore score = ContestScoreCalculator.calculate(START, POINTS, List.of(
                new ContestAttempt(1, "ACCEPTED", START.plusSeconds(59))));

        assertThat(score.penaltyMinutes()).isZero();
    }

    private static ContestAttempt attempt(long problemId, String verdict, int minutesAfterStart) {
        return new ContestAttempt(problemId, verdict, START.plusSeconds(minutesAfterStart * 60L));
    }
}
