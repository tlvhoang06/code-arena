package com.codearena.modules.submission.api;

import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.service.SubmissionException;
import com.codearena.modules.submission.service.SubmissionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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
