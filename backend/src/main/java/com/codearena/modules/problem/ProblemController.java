package com.codearena.modules.problem;

import com.codearena.common.api.PageResponse;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.problem.dto.AddTestCasesRequest;
import com.codearena.modules.problem.dto.AddTestCasesResponse;
import com.codearena.modules.problem.dto.ProblemDetailResponse;
import com.codearena.modules.problem.dto.ProblemSummaryResponse;
import com.codearena.modules.problem.dto.SetterProblemResponse;
import com.codearena.modules.problem.dto.SubmitReviewResponse;
import com.codearena.modules.problem.dto.UpsertProblemRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Problem catalog, authoring, test case upload, and review submission endpoints ({@code /api/problems/*}).
 */
@RestController
@RequestMapping("/api/problems")
public class ProblemController {

    private final ProblemService problemService;

    public ProblemController(ProblemService problemService) {
        this.problemService = problemService;
    }

    @GetMapping
    public PageResponse<ProblemSummaryResponse> listPublished(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) Integer minElo,
            @RequestParam(required = false) Integer maxElo,
            @RequestParam(required = false) String keyword
    ) {
        return problemService.listPublished(page, size, sort, difficulty, minElo, maxElo, keyword);
    }

    @GetMapping("/mine")
    @PreAuthorize("hasAnyRole('SETTER', 'ADMIN')")
    public PageResponse<SetterProblemResponse> listMine(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort
    ) {
        return problemService.listMyProblems(principal, status, page, size, sort);
    }

    @GetMapping("/{id}")
    public ProblemDetailResponse getDetail(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return problemService.getProblemDetail(id, principal);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('SETTER', 'ADMIN')")
    public ProblemDetailResponse create(
            @Valid @RequestBody UpsertProblemRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return problemService.createProblem(request, principal);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SETTER', 'ADMIN')")
    public ProblemDetailResponse update(
            @PathVariable Long id,
            @Valid @RequestBody UpsertProblemRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return problemService.updateProblem(id, request, principal);
    }

    @PostMapping("/{id}/testcases")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('SETTER', 'ADMIN')")
    public AddTestCasesResponse addTestCases(
            @PathVariable Long id,
            @Valid @RequestBody AddTestCasesRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return problemService.addTestCases(id, request, principal);
    }

    @PostMapping("/{id}/submit-review")
    @PreAuthorize("hasRole('SETTER')")
    public SubmitReviewResponse submitForReview(
            @PathVariable Long id,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return problemService.submitForReview(id, principal);
    }
}
