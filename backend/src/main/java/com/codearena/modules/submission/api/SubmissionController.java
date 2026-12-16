package com.codearena.modules.submission.api;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.service.SubmissionException;
import com.codearena.modules.submission.service.SubmissionHistory;
import com.codearena.modules.submission.service.SubmissionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Submission endpoints (API contract §6). The caller is the {@link UserPrincipal} that the JWT filter
 * puts in the security context.
 */
@RestController
@RequestMapping("/api/submissions")
public class SubmissionController {

    private final SubmissionService service;

    public SubmissionController(SubmissionService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public SubmissionAcceptedResponse create(@Valid @RequestBody CreateSubmissionRequest request,
                                             Authentication authentication) {
        return SubmissionAcceptedResponse.from(service.create(
                userId(authentication),
                request.problemId(),
                Language.valueOf(request.language()),
                request.sourceCode(),
                request.matchId(),
                request.contestId()
        ));
    }

    /** Own history, paged (contract §6.3). Source code is only available from {@code GET /{id}}. */
    @GetMapping("/me")
    public PageResponse<SubmissionHistoryItemResponse> history(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            Authentication authentication) {
        SubmissionHistory history = service.history(userId(authentication), page, size, sort);
        return PageResponse.of(history.page(), row ->
                SubmissionHistoryItemResponse.of(row, history.problemTitles().get(row.problemId())));
    }

    /** Only the owner or an admin gets the source code; everyone else gets the same 404 as a missing id. */
    @GetMapping("/{id}")
    public SubmissionDetailResponse get(@PathVariable long id, Authentication authentication) {
        boolean admin = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_ADMIN".equals(authority.getAuthority()));
        return SubmissionDetailResponse.from(service.get(id, userId(authentication), admin));
    }

    /** {@code getName()} would return the username, so the id is read from the principal itself. */
    private static long userId(Authentication authentication) {
        if (authentication.getPrincipal() instanceof UserPrincipal principal) {
            return principal.userId();
        }
        throw new SubmissionException(HttpStatus.UNAUTHORIZED, "Token does not identify a user");
    }
}
