package com.codearena.modules.submission.api;

import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.Submission;
import com.codearena.modules.submission.domain.SubmissionStatus;
import com.codearena.modules.submission.domain.Verdict;

import java.time.Instant;

public record SubmissionDetailResponse(
        Long id,
        Long userId,
        Long problemId,
        Language language,
        String sourceCode,
        SubmissionStatus status,
        Verdict verdict,
        Integer executionTimeMs,
        Integer memoryUsedKb,
        int passedTestCases,
        int totalTestCases,
        String compileOutput,
        String errorMessage,
        Long matchId,
        Long contestId,
        Instant submittedAt,
        Instant judgedAt
) {

    static SubmissionDetailResponse from(Submission s) {
        return new SubmissionDetailResponse(s.getId(), s.getUserId(), s.getProblemId(), s.getLanguage(),
                s.getSourceCode(), s.getStatus(), s.getVerdict(), s.getExecutionTimeMs(), s.getMemoryUsedKb(),
                s.getPassedTestCases(), s.getTotalTestCases(), s.getCompileOutput(), s.getErrorMessage(),
                s.getMatchId(), s.getContestId(), s.getSubmittedAt(), s.getJudgedAt());
    }
}
