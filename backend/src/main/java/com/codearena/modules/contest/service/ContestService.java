package com.codearena.modules.contest.service;

import com.codearena.common.api.ApiException;
import com.codearena.common.api.PageResponse;
import com.codearena.common.api.PaginationSupport;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.contest.api.dto.ContestDetailResponse;
import com.codearena.modules.contest.api.dto.ContestProblemRequest;
import com.codearena.modules.contest.api.dto.ContestProblemResponse;
import com.codearena.modules.contest.api.dto.ContestRegistrationResponse;
import com.codearena.modules.contest.api.dto.ContestSummaryResponse;
import com.codearena.modules.contest.api.dto.UpsertContestRequest;
import com.codearena.modules.contest.domain.Contest;
import com.codearena.modules.contest.domain.ContestParticipant;
import com.codearena.modules.contest.domain.ContestParticipantRepository;
import com.codearena.modules.contest.domain.ContestProblem;
import com.codearena.modules.contest.domain.ContestProblemRepository;
import com.codearena.modules.contest.domain.ContestRepository;
import com.codearena.modules.contest.domain.ContestStatus;
import com.codearena.modules.user.UserRole;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Contest CRUD and registration (api-contract §8.1–8.5). Every time rule reads {@code start_time}/
 * {@code end_time} against the clock, so it holds even in the second before the scheduler moves the
 * {@code status} column.
 */
@Service
public class ContestService {

    /** JSON sort names (api-contract §1.4) mapped to entity attributes. */
    private static final Map<String, String> SORT_FIELDS = Map.of(
            "startTime", "startTime",
            "endTime", "endTime",
            "createdAt", "createdAt",
            "title", "title"
    );
    private static final Sort DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "startTime");

    private final ContestRepository contests;
    private final ContestProblemRepository contestProblems;
    private final ContestParticipantRepository participants;
    private final ContestProblemLookup problemLookup;
    private final Clock clock;

    @Autowired
    public ContestService(ContestRepository contests, ContestProblemRepository contestProblems,
                          ContestParticipantRepository participants, ContestProblemLookup problemLookup) {
        this(contests, contestProblems, participants, problemLookup, Clock.systemUTC());
    }

    ContestService(ContestRepository contests, ContestProblemRepository contestProblems,
                   ContestParticipantRepository participants, ContestProblemLookup problemLookup, Clock clock) {
        this.contests = contests;
        this.contestProblems = contestProblems;
        this.participants = participants;
        this.problemLookup = problemLookup;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PageResponse<ContestSummaryResponse> list(int page, int size, String sort, String status) {
        Pageable pageable = PaginationSupport.toPageable(page, size, sort, DEFAULT_SORT, SORT_FIELDS);
        // The id makes the order total, so rows with equal values do not move between pages.
        pageable = PageRequest.of(
                pageable.getPageNumber(), pageable.getPageSize(), pageable.getSort().and(Sort.by("id")));
        Instant now = clock.instant();
        ContestStatus filter = parseStatus(status);
        Page<Contest> result = filter == null ? contests.findAll(pageable) : switch (filter) {
            case UPCOMING -> contests.findUpcoming(now, pageable);
            case ACTIVE -> contests.findActive(now, pageable);
            case CLOSED -> contests.findClosed(now, pageable);
        };
        return PageResponse.from(result.map(contest -> ContestSummaryResponse.of(contest, now)));
    }

    @Transactional(readOnly = true)
    public ContestDetailResponse get(long contestId, UserPrincipal caller) {
        Contest contest = findContest(contestId);
        return detail(contest, caller, clock.instant());
    }

    @Transactional
    public ContestDetailResponse create(UpsertContestRequest request, UserPrincipal caller) {
        Instant now = clock.instant();
        validate(request, now);
        if (contests.existsBySlug(request.slug())) {
            throw ApiException.conflict("Contest slug already exists");
        }
        Contest contest = Contest.create(caller.userId(), request.slug(), request.title(), request.description(),
                request.startTime(), request.endTime(), now);
        contest = saveContest(contest);
        replaceProblems(contest.getId(), request.problemsOrEmpty());
        return detail(contest, caller, now);
    }

    /** Only while UPCOMING, by its organizer or an admin; the problem list is replaced as a whole. */
    @Transactional
    public ContestDetailResponse update(long contestId, UpsertContestRequest request, UserPrincipal caller) {
        Instant now = clock.instant();
        Contest contest = findContest(contestId);
        if (!isAdmin(caller) && !contest.getOrganizerId().equals(caller.userId())) {
            throw ApiException.forbidden("Only the organizer of this contest or an admin can edit it");
        }
        if (contest.statusAt(now) != ContestStatus.UPCOMING) {
            throw ApiException.conflict("Contest can only be edited while UPCOMING");
        }
        validate(request, now);
        if (contests.existsBySlugAndIdNot(request.slug(), contestId)) {
            throw ApiException.conflict("Contest slug already exists");
        }
        contest.update(request.slug(), request.title(), request.description(),
                request.startTime(), request.endTime(), now);
        contest = saveContest(contest);
        replaceProblems(contestId, request.problemsOrEmpty());
        return detail(contest, caller, now);
    }

    /** Open until the contest ends, so late comers can still join a running contest. */
    @Transactional
    public ContestRegistrationResponse register(long contestId, UserPrincipal caller) {
        Instant now = clock.instant();
        Contest contest = findContest(contestId);
        if (contest.statusAt(now) == ContestStatus.CLOSED) {
            throw ApiException.conflict("Contest is already closed");
        }
        if (participants.existsByContestIdAndUserId(contestId, caller.userId())) {
            throw ApiException.conflict("Already registered for this contest");
        }
        ContestParticipant participant;
        try {
            participant = participants.saveAndFlush(ContestParticipant.register(contestId, caller.userId(), now));
        } catch (DataIntegrityViolationException ex) {
            // Two requests of the same user at once: UNIQUE (contest_id, user_id) lets only one in.
            throw ApiException.conflict("Already registered for this contest");
        }
        return new ContestRegistrationResponse(contestId, caller.userId(), participant.getRegisteredAt(),
                "Successfully registered");
    }

    private ContestDetailResponse detail(Contest contest, UserPrincipal caller, Instant now) {
        boolean registered = participants.existsByContestIdAndUserId(contest.getId(), caller.userId());
        long participantCount = participants.countByContestId(contest.getId());
        List<ContestProblemResponse> problems = canSeeProblems(contest, caller, registered, now)
                ? problemsOf(contest.getId())
                : List.of();
        return ContestDetailResponse.of(contest, now, problems, participantCount, registered);
    }

    /**
     * api-contract §8.2: the organizer and admins see the problems at any time; registered users once the
     * contest starts; everyone once it is over.
     */
    private static boolean canSeeProblems(Contest contest, UserPrincipal caller, boolean registered, Instant now) {
        if (isAdmin(caller) || contest.getOrganizerId().equals(caller.userId())) {
            return true;
        }
        return switch (contest.statusAt(now)) {
            case UPCOMING -> false;
            case ACTIVE -> registered;
            case CLOSED -> true;
        };
    }

    private List<ContestProblemResponse> problemsOf(long contestId) {
        List<ContestProblem> rows = contestProblems.findByContestIdOrderByOrderIndexAscLabelAsc(contestId);
        Map<Long, String> titles = problemLookup.findTitles(rows.stream().map(ContestProblem::getProblemId).toList());
        return rows.stream()
                .map(row -> new ContestProblemResponse(row.getProblemId(), row.getLabel(), row.getOrderIndex(),
                        row.getMaxPoints(), titles.get(row.getProblemId())))
                .toList();
    }

    private void replaceProblems(long contestId, List<ContestProblemRequest> problems) {
        contestProblems.deleteByContestId(contestId);
        contestProblems.saveAll(problems.stream()
                .map(p -> new ContestProblem(contestId, p.problemId(), p.label().trim(), p.orderIndex(),
                        p.maxPointsOrDefault()))
                .toList());
    }

    /** Rules Bean Validation cannot express (api-contract §8.3). */
    private void validate(UpsertContestRequest request, Instant now) {
        if (!request.startTime().isAfter(now)) {
            throw ApiException.badRequest("startTime must be in the future");
        }
        if (!request.endTime().isAfter(request.startTime())) {
            throw ApiException.badRequest("endTime must be after startTime");
        }
        List<ContestProblemRequest> problems = request.problemsOrEmpty();
        Set<Long> problemIds = new HashSet<>();
        Set<String> labels = new HashSet<>();
        Set<Integer> orderIndexes = new HashSet<>();
        for (ContestProblemRequest problem : problems) {
            if (!problemIds.add(problem.problemId())) {
                throw ApiException.badRequest("Duplicate problemId: " + problem.problemId());
            }
            if (!labels.add(problem.label().trim())) {
                throw ApiException.badRequest("Duplicate label: " + problem.label().trim());
            }
            if (!orderIndexes.add(problem.orderIndex())) {
                throw ApiException.badRequest("Duplicate orderIndex: " + problem.orderIndex());
            }
        }
        // Only PUBLISHED problems can be submitted to, so anything else would be a contest nobody can solve.
        Map<Long, String> published = problemLookup.findPublishedTitles(problemIds);
        for (Long problemId : problemIds) {
            if (!published.containsKey(problemId)) {
                throw ApiException.badRequest("Problem " + problemId + " does not exist or is not published");
            }
        }
    }

    private Contest saveContest(Contest contest) {
        try {
            return contests.saveAndFlush(contest);
        } catch (DataIntegrityViolationException ex) {
            // Another request took the slug between the check and the insert.
            throw ApiException.conflict("Contest slug already exists");
        }
    }

    private Contest findContest(long contestId) {
        return contests.findById(contestId).orElseThrow(() -> ApiException.notFound("Contest not found"));
    }

    private static ContestStatus parseStatus(String status) {
        if (status == null || status.isBlank()) {
            return null;
        }
        try {
            return ContestStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw ApiException.badRequest("Unsupported status: " + status.trim());
        }
    }

    private static boolean isAdmin(UserPrincipal caller) {
        return caller.role() == UserRole.ADMIN;
    }
}
