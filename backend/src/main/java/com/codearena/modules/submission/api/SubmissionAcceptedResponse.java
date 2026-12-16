package com.codearena.modules.submission.api;

import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.Submission;
import com.codearena.modules.submission.domain.SubmissionStatus;

import java.time.Instant;

public record SubmissionAcceptedResponse(
        Long id,
        Long userId,
        Long problemId,
        Language language,
        SubmissionStatus status,
        Long matchId,
        Long contestId,
        Instant submittedAt
) {

    static SubmissionAcceptedResponse from(Submission s) {
        return new SubmissionAcceptedResponse(s.getId(), s.getUserId(), s.getProblemId(), s.getLanguage(),
                s.getStatus(), s.getMatchId(), s.getContestId(), s.getSubmittedAt());
    }
}
