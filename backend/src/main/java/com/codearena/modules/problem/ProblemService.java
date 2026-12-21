package com.codearena.modules.problem;

import com.codearena.common.api.ApiException;
import com.codearena.common.api.PageResponse;
import com.codearena.common.api.PaginationSupport;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.problem.dto.AddTestCasesRequest;
import com.codearena.modules.problem.dto.AddTestCasesResponse;
import com.codearena.modules.problem.dto.AddedTestCaseResponse;
import com.codearena.modules.problem.dto.AdminProblemResponse;
import com.codearena.modules.problem.dto.ProblemDetailResponse;
import com.codearena.modules.problem.dto.ProblemSummaryResponse;
import com.codearena.modules.problem.dto.SampleTestCaseResponse;
import com.codearena.modules.problem.dto.SetterProblemResponse;
import com.codearena.modules.problem.dto.SubmitReviewResponse;
import com.codearena.modules.problem.dto.TestCaseInput;
import com.codearena.modules.problem.dto.UpdateProblemStatusRequest;
import com.codearena.modules.problem.dto.UpdateProblemStatusResponse;
import com.codearena.modules.problem.dto.UpsertProblemRequest;
import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRepository;
import com.codearena.modules.user.UserRole;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Core business logic for browsing, authoring, test-case uploading, and moderating problems.
 */
@Service
public class ProblemService {

    private static final int DEFAULT_ELO_DIFFICULTY = 1200;
    private static final int DEFAULT_TIME_LIMIT_MS = 1000;
    private static final int DEFAULT_MEMORY_LIMIT_MB = 256;
    private static final int DEFAULT_TEST_CASE_POINTS = 10;

    private static final Sort PUBLIC_DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "id");
    private static final Sort MINE_DEFAULT_SORT = Sort.by(Sort.Direction.DESC, "updatedAt");
    private static final Sort ADMIN_DEFAULT_SORT = Sort.by(Sort.Direction.ASC, "createdAt");

    private static final Map<String, String> PUBLIC_SORT_FIELDS = Map.of(
            "id", "id",
            "title", "title",
            "difficulty", "difficulty",
            "eloDifficulty", "eloDifficulty",
            "createdAt", "createdAt"
    );

    private static final Map<String, String> MODERATION_SORT_FIELDS = Map.of(
            "id", "id",
            "title", "title",
            "difficulty", "difficulty",
            "eloDifficulty", "eloDifficulty",
            "status", "status",
            "createdAt", "createdAt",
            "updatedAt", "updatedAt"
    );

    private final ProblemRepository problemRepository;
    private final TestCaseRepository testCaseRepository;
    private final UserRepository userRepository;

    public ProblemService(
            ProblemRepository problemRepository,
            TestCaseRepository testCaseRepository,
            UserRepository userRepository
    ) {
        this.problemRepository = problemRepository;
        this.testCaseRepository = testCaseRepository;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProblemSummaryResponse> listPublished(
            int page,
            int size,
            String sort,
            String difficulty,
            Integer minElo,
            Integer maxElo,
            String keyword
    ) {
        ProblemDifficulty parsedDifficulty = parseEnum(difficulty, ProblemDifficulty.class, "difficulty");
        Pageable pageable = PaginationSupport.toPageable(
                page, size, sort, PUBLIC_DEFAULT_SORT, PUBLIC_SORT_FIELDS);

        Specification<Problem> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("status"), ProblemStatus.PUBLISHED));

            if (parsedDifficulty != null) {
                predicates.add(cb.equal(root.get("difficulty"), parsedDifficulty));
            }
            if (minElo != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("eloDifficulty"), minElo));
            }
            if (maxElo != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("eloDifficulty"), maxElo));
            }
            if (keyword != null && !keyword.isBlank()) {
                String pattern = "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern),
                        cb.like(cb.lower(root.get("tags")), pattern)
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<Problem> result = problemRepository.findAll(spec, pageable);
        return PageResponse.from(result.map(ProblemSummaryResponse::from));
    }

    @Transactional(readOnly = true)
    public ProblemDetailResponse getProblemDetail(Long problemId, UserPrincipal principal) {
        Problem problem = findProblemOrThrow(problemId);
        if (!canViewProblem(problem, principal)) {
            throw ApiException.notFound("Problem not found");
        }
        List<SampleTestCaseResponse> sampleTestCases = testCaseRepository
                .findByProblemIdAndSampleTrueOrderByOrderIndexAsc(problemId)
                .stream()
                .map(SampleTestCaseResponse::from)
                .toList();
        if (isAuthorOrAdmin(problem, principal)) {
            long totalTestCases = testCaseRepository.countByProblemId(problemId);
            int maxOrderIndex = totalTestCases == 0
                    ? 0
                    : testCaseRepository.findMaxOrderIndexByProblemId(problemId);
            return ProblemDetailResponse.withAuthorDetails(
                    problem, sampleTestCases, totalTestCases, maxOrderIndex);
        }
        return ProblemDetailResponse.withSamples(problem, sampleTestCases);
    }

    @Transactional
    public ProblemDetailResponse createProblem(UpsertProblemRequest request, UserPrincipal principal) {
        String slug = requireTrimmed(request.slug(), 120, "Slug");
        String title = requireTrimmed(request.title(), 200, "Title");
        String description = requireNonBlank(request.description(), "Description");

        if (problemRepository.existsBySlug(slug)) {
            throw ApiException.conflict("Problem slug already exists");
        }

        Problem problem = new Problem();
        applyProblemFields(problem, request, slug, title, description, false);
        problem.setStatus(ProblemStatus.DRAFT);
        problem.setAuthorId(principal.userId());

        try {
            Problem saved = problemRepository.saveAndFlush(problem);
            return ProblemDetailResponse.withoutSamplesForAuthor(saved);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("Problem slug already exists");
        }
    }

    @Transactional
    public ProblemDetailResponse updateProblem(
            Long problemId,
            UpsertProblemRequest request,
            UserPrincipal principal
    ) {
        Problem problem = findProblemOrThrow(problemId);
        requireOwnerOrAdmin(problem, principal);

        String slug = requireTrimmed(request.slug(), 120, "Slug");
        String title = requireTrimmed(request.title(), 200, "Title");
        String description = requireNonBlank(request.description(), "Description");

        if (problemRepository.existsBySlugAndIdNot(slug, problemId)) {
            throw ApiException.conflict("Problem slug already exists");
        }

        boolean preserveEditorialWhenAbsent = request.editorial() == null;
        applyProblemFields(problem, request, slug, title, description, preserveEditorialWhenAbsent);

        try {
            Problem saved = problemRepository.saveAndFlush(problem);
            return ProblemDetailResponse.withoutSamplesForAuthor(saved);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("Problem slug already exists");
        }
    }

    @Transactional
    public AddTestCasesResponse addTestCases(
            Long problemId,
            AddTestCasesRequest request,
            UserPrincipal principal
    ) {
        Problem problem = findProblemOrThrow(problemId);
        requireOwnerOrAdmin(problem, principal);

        Set<Integer> requestedOrderIndexes = new HashSet<>();
        for (TestCaseInput item : request.testCases()) {
            if (!requestedOrderIndexes.add(item.orderIndex())) {
                throw ApiException.badRequest("Duplicate orderIndex in request: " + item.orderIndex());
            }
        }

        Set<Integer> existingOrderIndexes = testCaseRepository
                .findExistingOrderIndexes(problemId, requestedOrderIndexes);
        if (!existingOrderIndexes.isEmpty()) {
            throw ApiException.conflict("Test case orderIndex already exists: " + existingOrderIndexes);
        }

        List<TestCase> entities = request.testCases().stream()
                .map(item -> toTestCaseEntity(problemId, item))
                .toList();

        try {
            List<TestCase> saved = testCaseRepository.saveAllAndFlush(entities);
            List<AddedTestCaseResponse> responses = saved.stream()
                    .map(AddedTestCaseResponse::from)
                    .toList();
            return new AddTestCasesResponse(problemId, responses.size(), responses);
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("Duplicate test case orderIndex for problem " + problemId);
        }
    }

    @Transactional(readOnly = true)
    public PageResponse<SetterProblemResponse> listMyProblems(
            UserPrincipal principal,
            String status,
            int page,
            int size,
            String sort
    ) {
        ProblemStatus parsedStatus = parseEnum(status, ProblemStatus.class, "status");
        Pageable pageable = PaginationSupport.toPageable(
                page, size, sort, MINE_DEFAULT_SORT, MODERATION_SORT_FIELDS);

        Specification<Problem> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("authorId"), principal.userId()));
            if (parsedStatus != null) {
                predicates.add(cb.equal(root.get("status"), parsedStatus));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<Problem> result = problemRepository.findAll(spec, pageable);
        Map<Long, Long> testCaseCounts = loadTestCaseCounts(result.getContent());
        return PageResponse.from(result.map(problem ->
                SetterProblemResponse.from(problem, testCaseCounts.getOrDefault(problem.getId(), 0L))));
    }

    @Transactional
    public SubmitReviewResponse submitForReview(Long problemId, UserPrincipal principal) {
        Problem problem = findProblemOrThrow(problemId);
        if (principal.role() != UserRole.SETTER || !problem.getAuthorId().equals(principal.userId())) {
            throw ApiException.forbidden("Only the author setter can submit this problem for review");
        }
        if (problem.getStatus() != ProblemStatus.DRAFT) {
            throw ApiException.conflict("Only DRAFT problems can be submitted for review");
        }
        if (testCaseRepository.countByProblemId(problemId) < 1) {
            throw ApiException.conflict("Problem must have at least one test case before review");
        }

        problem.setStatus(ProblemStatus.PENDING_REVIEW);
        Problem saved = problemRepository.saveAndFlush(problem);
        return SubmitReviewResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminProblemResponse> listAdminProblems(
            String status,
            Long authorId,
            int page,
            int size,
            String sort
    ) {
        ProblemStatus parsedStatus = parseEnum(status, ProblemStatus.class, "status");
        Pageable pageable = PaginationSupport.toPageable(
                page, size, sort, ADMIN_DEFAULT_SORT, MODERATION_SORT_FIELDS);

        Specification<Problem> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (parsedStatus != null) {
                predicates.add(cb.equal(root.get("status"), parsedStatus));
            }
            if (authorId != null) {
                predicates.add(cb.equal(root.get("authorId"), authorId));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };

        Page<Problem> result = problemRepository.findAll(spec, pageable);
        List<Problem> problems = result.getContent();
        Map<Long, Long> testCaseCounts = loadTestCaseCounts(problems);
        Map<Long, String> authorNames = loadAuthorDisplayNames(problems);

        return PageResponse.from(result.map(problem -> AdminProblemResponse.from(
                problem,
                authorNames.getOrDefault(problem.getAuthorId(), "Unknown"),
                testCaseCounts.getOrDefault(problem.getId(), 0L)
        )));
    }

    @Transactional
    public UpdateProblemStatusResponse updateStatusByAdmin(
            Long problemId,
            UpdateProblemStatusRequest request,
            UserPrincipal principal
    ) {
        Problem problem = findProblemOrThrow(problemId);
        ProblemStatus current = problem.getStatus();
        ProblemStatus target = request.status();

        if (!isValidAdminTransition(current, target, problem, principal)) {
            throw ApiException.conflict("Invalid problem status transition from " + current + " to " + target);
        }

        problem.setStatus(target);
        if (target == ProblemStatus.PUBLISHED) {
            problem.setApprovedBy(principal.userId());
            problem.setApprovedAt(Instant.now());
        }

        Problem saved = problemRepository.saveAndFlush(problem);
        return UpdateProblemStatusResponse.from(saved);
    }

    private Problem findProblemOrThrow(Long problemId) {
        return problemRepository.findById(problemId)
                .orElseThrow(() -> ApiException.notFound("Problem not found"));
    }

    private static boolean canViewProblem(Problem problem, UserPrincipal principal) {
        if (problem.getStatus() == ProblemStatus.PUBLISHED) {
            return true;
        }
        return isAuthorOrAdmin(problem, principal);
    }

    private static boolean isAuthorOrAdmin(Problem problem, UserPrincipal principal) {
        if (principal.role() == UserRole.ADMIN) {
            return true;
        }
        return principal.role() == UserRole.SETTER
                && problem.getAuthorId().equals(principal.userId());
    }

    private static void requireOwnerOrAdmin(Problem problem, UserPrincipal principal) {
        if (principal.role() == UserRole.ADMIN) {
            return;
        }
        if (!problem.getAuthorId().equals(principal.userId())) {
            throw ApiException.forbidden("Only the problem author or admin can modify this problem");
        }
    }

    private static boolean isValidAdminTransition(
            ProblemStatus current,
            ProblemStatus target,
            Problem problem,
            UserPrincipal principal
    ) {
        if (current == target) {
            return false;
        }
        return switch (current) {
            case DRAFT -> target == ProblemStatus.PENDING_REVIEW
                    && problem.getAuthorId().equals(principal.userId());
            case PENDING_REVIEW -> target == ProblemStatus.PUBLISHED || target == ProblemStatus.HIDDEN;
            case PUBLISHED -> target == ProblemStatus.HIDDEN;
            case HIDDEN -> target == ProblemStatus.PUBLISHED;
        };
    }

    private Map<Long, Long> loadTestCaseCounts(List<Problem> problems) {
        if (problems.isEmpty()) {
            return Map.of();
        }
        Set<Long> problemIds = problems.stream()
                .map(Problem::getId)
                .collect(Collectors.toSet());
        return testCaseRepository.countByProblemIds(problemIds).stream()
                .collect(Collectors.toMap(
                        TestCaseRepository.ProblemTestCaseCount::getProblemId,
                        TestCaseRepository.ProblemTestCaseCount::getTotalCount
                ));
    }

    private Map<Long, String> loadAuthorDisplayNames(List<Problem> problems) {
        if (problems.isEmpty()) {
            return Map.of();
        }
        Set<Long> authorIds = problems.stream()
                .map(Problem::getAuthorId)
                .collect(Collectors.toSet());
        return userRepository.findAllById(authorIds).stream()
                .collect(Collectors.toMap(User::getId, User::getDisplayName));
    }

    private static void applyProblemFields(
            Problem problem,
            UpsertProblemRequest request,
            String slug,
            String title,
            String description,
            boolean preserveEditorialWhenAbsent
    ) {
        problem.setSlug(slug);
        problem.setTitle(title);
        problem.setDescription(description);
        problem.setInputFormat(request.inputFormat());
        problem.setOutputFormat(request.outputFormat());
        problem.setConstraintsText(request.constraintsText());
        problem.setSampleInput(request.sampleInput());
        problem.setSampleOutput(request.sampleOutput());
        if (!preserveEditorialWhenAbsent || request.editorial() != null) {
            problem.setEditorial(request.editorial() != null && !request.editorial().isBlank()
                    ? request.editorial()
                    : null);
        }
        problem.setDifficulty(request.difficulty());
        problem.setEloDifficulty(request.eloDifficulty() != null ? request.eloDifficulty() : DEFAULT_ELO_DIFFICULTY);
        problem.setTags(request.tags() != null ? request.tags().trim() : "");
        problem.setTimeLimitMs(request.timeLimitMs() != null ? request.timeLimitMs() : DEFAULT_TIME_LIMIT_MS);
        problem.setMemoryLimitMb(request.memoryLimitMb() != null ? request.memoryLimitMb() : DEFAULT_MEMORY_LIMIT_MB);
    }

    private static TestCase toTestCaseEntity(Long problemId, TestCaseInput item) {
        TestCase testCase = new TestCase();
        testCase.setProblemId(problemId);
        testCase.setOrderIndex(item.orderIndex());
        testCase.setInputData(item.inputData());
        testCase.setExpectedOutput(item.expectedOutput());
        testCase.setSample(Boolean.TRUE.equals(item.isSample()));
        testCase.setPoints(item.points() != null ? item.points() : DEFAULT_TEST_CASE_POINTS);
        return testCase;
    }

    private static <E extends Enum<E>> E parseEnum(String raw, Class<E> enumClass, String fieldName) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            return Enum.valueOf(enumClass, raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw ApiException.badRequest("Invalid " + fieldName + ": " + raw);
        }
    }

    private static String requireTrimmed(String value, int maxLength, String fieldName) {
        String trimmed = value == null ? "" : value.trim();
        if (trimmed.isEmpty() || trimmed.length() > maxLength) {
            throw ApiException.badRequest(fieldName + " must be between 1 and " + maxLength + " characters");
        }
        return trimmed;
    }

    private static String requireNonBlank(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            throw ApiException.badRequest(fieldName + " is required");
        }
        return value;
    }
}
