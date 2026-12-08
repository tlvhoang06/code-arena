package com.codearena.modules.submission.service;

import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.Submission;
import com.codearena.modules.submission.domain.SubmissionRepository;
import com.codearena.modules.submission.problem.ProblemCatalog;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;

@Service
public class SubmissionService {

    static final int MAX_SOURCE_BYTES = 64 * 1024;

    private final SubmissionRepository repository;
    private final ProblemCatalog problems;
    private final ApplicationEventPublisher events;

    public SubmissionService(SubmissionRepository repository, ProblemCatalog problems,
                             ApplicationEventPublisher events) {
        this.repository = repository;
        this.problems = problems;
        this.events = events;
    }

    /** Stores a QUEUED submission and returns at once; judging starts after the transaction commits. */
    @Transactional
    public Submission create(long userId, long problemId, Language language, String sourceCode,
                             Long matchId, Long contestId) {
        if (matchId != null && contestId != null) {
            throw badRequest("matchId and contestId cannot both be set");
        }
        // Accepting these without the match/contest permission checks would let anyone submit into them.
        if (matchId != null || contestId != null) {
            throw badRequest("Match and contest submissions are not supported yet");
        }
        if (sourceCode.getBytes(StandardCharsets.UTF_8).length > MAX_SOURCE_BYTES) {
            throw badRequest("sourceCode must not exceed 64KB");
        }
        if (sourceCode.indexOf('\u0000') >= 0) {
            throw badRequest("sourceCode must not contain NUL characters");
        }
        if (!problems.isPublished(problemId)) {
            throw notFound("Problem not found");
        }
        Submission submission = repository.save(Submission.queued(userId, problemId, language, sourceCode));
        events.publishEvent(new SubmissionQueuedEvent(submission.getId()));
        return submission;
    }

    /** Other users get the same 404 as for a missing id, so ids cannot be probed. */
    @Transactional(readOnly = true)
    public Submission get(long submissionId, long userId, boolean admin) {
        return repository.findById(submissionId)
                .filter(submission -> admin || submission.getUserId() == userId)
                .orElseThrow(() -> notFound("Submission not found"));
    }

    private static SubmissionException badRequest(String message) {
        return new SubmissionException(HttpStatus.BAD_REQUEST, message);
    }

    private static SubmissionException notFound(String message) {
        return new SubmissionException(HttpStatus.NOT_FOUND, message);
    }
}
