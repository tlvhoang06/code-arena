package com.codearena.modules.submission.domain;

import java.time.Instant;

/**
 * One row of the submission history. It is a projection that never selects the source code, the
 * compiler output or the error message, so a list cannot leak them and does not load up to 64KB per row.
 */
public record SubmissionSummary(
        Long id,
        Long problemId,
        Language language,
        SubmissionStatus status,
        Verdict verdict,
        Integer executionTimeMs,
        Integer memoryUsedKb,
        Long matchId,
        Long contestId,
        Instant submittedAt
) {
}
