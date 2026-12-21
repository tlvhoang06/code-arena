package com.codearena.modules.submission.api;

import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.SubmissionStatus;
import com.codearena.modules.submission.domain.SubmissionSummary;
import com.codearena.modules.submission.domain.Verdict;

import java.time.Instant;

/** A row of {@code GET /api/submissions/me}. Deliberately has no source code or judge messages. */
public record SubmissionHistoryItemResponse(
        Long id,
        Long problemId,
        String problemTitle,
        Language language,
        SubmissionStatus status,
        Verdict verdict,
        Integer executionTimeMs,
        Integer memoryUsedKb,
        Long matchId,
        Long contestId,
        Instant submittedAt
) {

    static SubmissionHistoryItemResponse of(SubmissionSummary s, String problemTitle) {
        return new SubmissionHistoryItemResponse(s.id(), s.problemId(), problemTitle, s.language(), s.status(),
                s.verdict(), s.executionTimeMs(), s.memoryUsedKb(), s.matchId(), s.contestId(), s.submittedAt());
    }
}
