package com.codearena.modules.problem;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.codearena.common.api.ApiException;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.problem.dto.AddTestCasesRequest;
import com.codearena.modules.problem.dto.TestCaseInput;
import com.codearena.modules.problem.dto.UpdateProblemStatusRequest;
import com.codearena.modules.problem.dto.UpdateProblemStatusResponse;
import com.codearena.modules.problem.dto.UpsertProblemRequest;
import com.codearena.modules.user.UserRepository;
import com.codearena.modules.user.UserRole;
import java.lang.reflect.Field;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class ProblemServiceTest {

    @Mock
    private ProblemRepository problemRepository;

    @Mock
    private TestCaseRepository testCaseRepository;

    @Mock
    private UserRepository userRepository;

    private ProblemService problemService;

    @BeforeEach
    void setUp() {
        problemService = new ProblemService(problemRepository, testCaseRepository, userRepository);
    }

    @Test
    void getProblemDetailEnforcesVisibilityRulesByRoleAndAuthor() {
        Problem draft = createProblem(10L, "draft-prob", 50L, ProblemStatus.DRAFT);
        draft.setEditorial("Secret author editorial");
        when(problemRepository.findById(10L)).thenReturn(Optional.of(draft));
        when(testCaseRepository.findByProblemIdAndSampleTrueOrderByOrderIndexAsc(10L)).thenReturn(List.of());
        when(testCaseRepository.countByProblemId(10L)).thenReturn(4L);
        when(testCaseRepository.findMaxOrderIndexByProblemId(10L)).thenReturn(7);

        UserPrincipal coder = new UserPrincipal(99L, "coder", UserRole.CODER);
        UserPrincipal otherSetter = new UserPrincipal(51L, "other_setter", UserRole.SETTER);
        UserPrincipal authorSetter = new UserPrincipal(50L, "author_setter", UserRole.SETTER);
        UserPrincipal admin = new UserPrincipal(1L, "admin", UserRole.ADMIN);

        assertApiStatus(() -> problemService.getProblemDetail(10L, coder), HttpStatus.NOT_FOUND);
        assertApiStatus(() -> problemService.getProblemDetail(10L, otherSetter), HttpStatus.NOT_FOUND);

        var authorView = problemService.getProblemDetail(10L, authorSetter);
        assertThat(authorView.id()).isEqualTo(10L);
        assertThat(authorView.editorial()).isEqualTo("Secret author editorial");
        assertThat(authorView.testCaseCount()).isEqualTo(4L);
        assertThat(authorView.maxOrderIndex()).isEqualTo(7);

        var adminView = problemService.getProblemDetail(10L, admin);
        assertThat(adminView.id()).isEqualTo(10L);
        assertThat(adminView.editorial()).isEqualTo("Secret author editorial");

        draft.setStatus(ProblemStatus.PUBLISHED);
        var coderPublishedView = problemService.getProblemDetail(10L, coder);
        assertThat(coderPublishedView.editorial()).isNull();
        assertThat(coderPublishedView.testCaseCount()).isNull();
        assertThat(coderPublishedView.maxOrderIndex()).isNull();

        var otherSetterPublishedView = problemService.getProblemDetail(10L, otherSetter);
        assertThat(otherSetterPublishedView.editorial()).isNull();
    }

    @Test
    void updateProblemPreservesExistingEditorialWhenOmittedFromRequest() {
        Problem existing = createProblem(15L, "two-sum", 10L, ProblemStatus.DRAFT);
        existing.setEditorial("Original editorial");
        when(problemRepository.findById(15L)).thenReturn(Optional.of(existing));
        when(problemRepository.existsBySlugAndIdNot("two-sum", 15L)).thenReturn(false);
        when(problemRepository.saveAndFlush(any(Problem.class))).thenAnswer(inv -> inv.getArgument(0));

        UserPrincipal setter = new UserPrincipal(10L, "setter_1", UserRole.SETTER);
        UpsertProblemRequest omitEditorialRequest = new UpsertProblemRequest(
                "two-sum", "Two Sum Updated", "Updated desc",
                null, null, null, null, null, null,
                ProblemDifficulty.EASY, 900, "array", 1000, 256
        );

        var updated = problemService.updateProblem(15L, omitEditorialRequest, setter);
        assertThat(updated.editorial()).isEqualTo("Original editorial");

        UpsertProblemRequest clearEditorialRequest = new UpsertProblemRequest(
                "two-sum", "Two Sum Updated", "Updated desc",
                null, null, null, null, null, "",
                ProblemDifficulty.EASY, 900, "array", 1000, 256
        );
        var cleared = problemService.updateProblem(15L, clearEditorialRequest, setter);
        assertThat(cleared.editorial()).isNull();
    }

    @Test
    void createProblemAppliesSchemaDefaultsAndRejectsDuplicateSlug() {
        UserPrincipal setter = new UserPrincipal(10L, "setter_1", UserRole.SETTER);
        UpsertProblemRequest request = new UpsertProblemRequest(
                "binary-search", "Binary Search", "Find x",
                null, null, null, null, null, null,
                ProblemDifficulty.EASY, null, null, null, null
        );

        when(problemRepository.existsBySlug("binary-search")).thenReturn(false);
        when(problemRepository.saveAndFlush(any(Problem.class))).thenAnswer(inv -> inv.getArgument(0));

        var created = problemService.createProblem(request, setter);
        assertThat(created.status()).isEqualTo(ProblemStatus.DRAFT);
        assertThat(created.eloDifficulty()).isEqualTo(1200);
        assertThat(created.timeLimitMs()).isEqualTo(1000);
        assertThat(created.memoryLimitMb()).isEqualTo(256);
        assertThat(created.tags()).isEmpty();
        assertThat(created.sampleTestCases()).isNull();

        when(problemRepository.existsBySlug("binary-search")).thenReturn(true);
        assertApiStatus(() -> problemService.createProblem(request, setter), HttpStatus.CONFLICT);
    }

    @Test
    void addTestCasesRejectsDuplicateIndexesInRequest400AndInDatabase409() {
        Problem problem = createProblem(5L, "two-sum", 10L, ProblemStatus.DRAFT);
        when(problemRepository.findById(5L)).thenReturn(Optional.of(problem));
        UserPrincipal setter = new UserPrincipal(10L, "setter_1", UserRole.SETTER);

        AddTestCasesRequest duplicateInBody = new AddTestCasesRequest(List.of(
                new TestCaseInput(1, "1", "1", true, 10),
                new TestCaseInput(1, "2", "2", false, 10)
        ));
        assertApiStatus(() -> problemService.addTestCases(5L, duplicateInBody, setter), HttpStatus.BAD_REQUEST);

        AddTestCasesRequest conflictInDb = new AddTestCasesRequest(List.of(
                new TestCaseInput(1, "1", "1", true, 10),
                new TestCaseInput(2, "2", "2", false, 10)
        ));
        when(testCaseRepository.findExistingOrderIndexes(5L, Set.of(1, 2))).thenReturn(Set.of(1));
        assertApiStatus(() -> problemService.addTestCases(5L, conflictInDb, setter), HttpStatus.CONFLICT);
    }

    @Test
    void submitForReviewRequiresDraftStatusAndAtLeastOneTestCase() {
        UserPrincipal setter = new UserPrincipal(10L, "setter_1", UserRole.SETTER);
        UserPrincipal otherSetter = new UserPrincipal(11L, "setter_2", UserRole.SETTER);

        Problem draft = createProblem(7L, "prob-7", 10L, ProblemStatus.DRAFT);
        when(problemRepository.findById(7L)).thenReturn(Optional.of(draft));

        assertApiStatus(() -> problemService.submitForReview(7L, otherSetter), HttpStatus.FORBIDDEN);

        when(testCaseRepository.countByProblemId(7L)).thenReturn(0L);
        assertApiStatus(() -> problemService.submitForReview(7L, setter), HttpStatus.CONFLICT);

        when(testCaseRepository.countByProblemId(7L)).thenReturn(2L);
        when(problemRepository.saveAndFlush(any(Problem.class))).thenAnswer(inv -> inv.getArgument(0));
        var submitted = problemService.submitForReview(7L, setter);
        assertThat(submitted.status()).isEqualTo(ProblemStatus.PENDING_REVIEW);

        assertApiStatus(() -> problemService.submitForReview(7L, setter), HttpStatus.CONFLICT);
    }

    @Test
    void adminStatusTransitionEnforcesLifecycleAndRecordsApprover() {
        UserPrincipal admin = new UserPrincipal(20L, "admin_1", UserRole.ADMIN);
        Problem problem = createProblem(9L, "prob-9", 10L, ProblemStatus.DRAFT);
        when(problemRepository.findById(9L)).thenReturn(Optional.of(problem));
        when(problemRepository.saveAndFlush(any(Problem.class))).thenAnswer(inv -> inv.getArgument(0));

        // Direct DRAFT -> PUBLISHED is rejected with 409
        assertApiStatus(() -> problemService.updateStatusByAdmin(
                9L, new UpdateProblemStatusRequest(ProblemStatus.PUBLISHED), admin), HttpStatus.CONFLICT);

        // Admin cannot transition another setter's DRAFT -> PENDING_REVIEW via PATCH status
        assertApiStatus(() -> problemService.updateStatusByAdmin(
                9L, new UpdateProblemStatusRequest(ProblemStatus.PENDING_REVIEW), admin), HttpStatus.CONFLICT);

        problem.setStatus(ProblemStatus.PENDING_REVIEW);
        UpdateProblemStatusResponse published = problemService.updateStatusByAdmin(
                9L, new UpdateProblemStatusRequest(ProblemStatus.PUBLISHED), admin);
        assertThat(published.status()).isEqualTo(ProblemStatus.PUBLISHED);
        assertThat(published.approvedBy()).isEqualTo(20L);
        assertThat(published.approvedAt()).isNotNull();

        UpdateProblemStatusResponse hidden = problemService.updateStatusByAdmin(
                9L, new UpdateProblemStatusRequest(ProblemStatus.HIDDEN), admin);
        assertThat(hidden.status()).isEqualTo(ProblemStatus.HIDDEN);
    }

    private static void assertApiStatus(
            org.assertj.core.api.ThrowableAssert.ThrowingCallable call,
            HttpStatus expectedStatus
    ) {
        assertThatThrownBy(call)
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> assertThat(((ApiException) ex).getStatus()).isEqualTo(expectedStatus));
    }

    private static Problem createProblem(Long id, String slug, Long authorId, ProblemStatus status) {
        Problem problem = new Problem();
        problem.setSlug(slug);
        problem.setTitle("Title " + slug);
        problem.setDescription("Description");
        problem.setDifficulty(ProblemDifficulty.MEDIUM);
        problem.setAuthorId(authorId);
        problem.setStatus(status);
        try {
            Field idField = Problem.class.getDeclaredField("id");
            idField.setAccessible(true);
            idField.set(problem, id);
        } catch (ReflectiveOperationException ex) {
            throw new IllegalStateException(ex);
        }
        return problem;
    }
}
