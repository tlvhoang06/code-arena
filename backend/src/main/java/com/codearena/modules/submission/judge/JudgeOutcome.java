package com.codearena.modules.submission.judge;

import com.codearena.modules.submission.domain.Verdict;

public record JudgeOutcome(
        Verdict verdict,
        Integer executionTimeMs,
        Integer memoryUsedKb,
        int passedTestCases,
        int totalTestCases,
        String compileOutput,
        String errorMessage
) {

    public static JudgeOutcome systemError(int totalTestCases, String message) {
        return new JudgeOutcome(Verdict.SYSTEM_ERROR, null, null, 0, totalTestCases, null, message);
    }
}
