package com.codearena.modules.problem;

import com.codearena.common.api.PageResponse;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.problem.dto.AdminProblemResponse;
import com.codearena.modules.problem.dto.UpdateProblemStatusRequest;
import com.codearena.modules.problem.dto.UpdateProblemStatusResponse;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Admin moderation endpoints for problems ({@code /api/admin/problems/*}).
 */
@RestController
@RequestMapping("/api/admin/problems")
@PreAuthorize("hasRole('ADMIN')")
public class AdminProblemController {

    private final ProblemService problemService;

    public AdminProblemController(ProblemService problemService) {
        this.problemService = problemService;
    }

    @GetMapping
    public PageResponse<AdminProblemResponse> listAdminProblems(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long authorId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort
    ) {
        return problemService.listAdminProblems(status, authorId, page, size, sort);
    }

    @PatchMapping("/{id}/status")
    public UpdateProblemStatusResponse updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateProblemStatusRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return problemService.updateStatusByAdmin(id, request, principal);
    }
}
