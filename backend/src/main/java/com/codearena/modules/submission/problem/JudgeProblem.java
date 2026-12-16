package com.codearena.modules.submission.problem;

/** The few problem attributes the judge needs. */
public record JudgeProblem(long id, int timeLimitMs, int memoryLimitMb) {
}
