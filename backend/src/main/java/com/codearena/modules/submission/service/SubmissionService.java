package com.codearena.modules.submission.service;

import com.codearena.modules.contest.ContestSubmissionGateway;
import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.Submission;
import com.codearena.modules.submission.domain.SubmissionRepository;
import com.codearena.modules.submission.domain.SubmissionSummary;
import com.codearena.modules.submission.problem.ProblemCatalog;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class SubmissionService {

    static final int MAX_SOURCE_BYTES = 64 * 1024;
    static final int MAX_PAGE_SIZE = 100;
    /** Sort fields of the history (API contract §1.4); they are also the entity attribute names. */
    private static final Set<String> HISTORY_SORT_FIELDS = Set.of("id", "submittedAt", "executionTimeMs", "memoryUsedKb");

    private final SubmissionRepository repository;
    private final ProblemCatalog problems;
    private final ApplicationEventPublisher events;
    private final ContestSubmissionGateway contests;

    public SubmissionService(SubmissionRepository repository, ProblemCatalog problems,
                             ApplicationEventPublisher events, ContestSubmissionGateway contests) {
        this.repository = repository;
        this.problems = problems;
        this.events = events;
        this.contests = contests;
    }

    /** Stores a QUEUED submission and returns at once; judging starts after the transaction commits. */
    @Transactional
    public Submission create(long userId, long problemId, Language language, String sourceCode,
                             Long matchId, Long contestId) {
        if (matchId != null && contestId != null) {
            throw badRequest("matchId and contestId cannot both be set");
        }
        // Accepting this without the match permission checks would let anyone submit into a match.
        if (matchId != null) {
            throw badRequest("Match submissions are not supported yet");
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
        Submission submission = Submission.queued(userId, problemId, language, sourceCode, contestId);
        if (contestId != null) {
            // Checked at the very instant that is stored, so a submission accepted here always counts.
            contests.requireSubmittable(contestId, userId, problemId, submission.getSubmittedAt());
        }
        submission = repository.save(submission);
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

    /**
     * The caller's own history, newest first unless {@code sort} says otherwise ({@code "field,asc|desc"}).
     * It never contains source code; that is only returned by {@link #get}.
     */
    @Transactional(readOnly = true)
    public SubmissionHistory history(long userId, int page, int size, String sort) {
        if (page < 0) {
            throw badRequest("page must not be negative");
        }
        if (size < 1) {
            throw badRequest("size must be at least 1");
        }
        Page<SubmissionSummary> result = repository.findHistory(
                userId, PageRequest.of(page, Math.min(size, MAX_PAGE_SIZE), parseSort(sort)));
        List<Long> problemIds = result.getContent().stream().map(SubmissionSummary::problemId).distinct().toList();
        return new SubmissionHistory(result, problems.findTitles(problemIds));
    }

    private static Sort parseSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Direction.DESC, "submittedAt", "id");
        }
        String[] parts = sort.split(",", -1);
        String field = parts[0].trim();
        if (parts.length > 2 || !HISTORY_SORT_FIELDS.contains(field)) {
            throw badRequest("Unsupported sort property: " + field);
        }
        Sort.Direction direction = Sort.Direction.DESC;
        if (parts.length == 2) {
            direction = switch (parts[1].trim().toLowerCase(Locale.ROOT)) {
                case "asc" -> Sort.Direction.ASC;
                case "desc" -> Sort.Direction.DESC;
                default -> throw badRequest("Unsupported sort direction: " + parts[1].trim());
            };
        }
        // The id makes the order total, so rows with equal values do not move between pages.
        return field.equals("id") ? Sort.by(direction, "id") : Sort.by(direction, field, "id");
    }

    private static SubmissionException badRequest(String message) {
        return new SubmissionException(HttpStatus.BAD_REQUEST, message);
    }

    private static SubmissionException notFound(String message) {
        return new SubmissionException(HttpStatus.NOT_FOUND, message);
    }
}
