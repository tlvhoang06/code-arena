package com.codearena.modules.contest.api;

import com.codearena.common.api.PageResponse;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.contest.api.dto.ContestDetailResponse;
import com.codearena.modules.contest.api.dto.ContestRegistrationResponse;
import com.codearena.modules.contest.api.dto.ContestSummaryResponse;
import com.codearena.modules.contest.api.dto.UpsertContestRequest;
import com.codearena.modules.contest.service.ContestService;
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
 * Contest endpoints (api-contract §8.1–8.5). The leaderboard of a contest is served by
 * {@code LeaderboardController} ({@code GET /api/contests/{id}/leaderboard}).
 */
@RestController
@RequestMapping("/api/contests")
public class ContestController {

    private final ContestService service;

    public ContestController(ContestService service) {
        this.service = service;
    }

    @GetMapping
    public PageResponse<ContestSummaryResponse> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String status
    ) {
        return service.list(page, size, sort, status);
    }

    @GetMapping("/{id}")
    public ContestDetailResponse get(@PathVariable long id, @AuthenticationPrincipal UserPrincipal principal) {
        return service.get(id, principal);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    public ContestDetailResponse create(@Valid @RequestBody UpsertContestRequest request,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return service.create(request, principal);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('ORGANIZER', 'ADMIN')")
    public ContestDetailResponse update(@PathVariable long id, @Valid @RequestBody UpsertContestRequest request,
                                        @AuthenticationPrincipal UserPrincipal principal) {
        return service.update(id, request, principal);
    }

    @PostMapping("/{id}/register")
    public ContestRegistrationResponse register(@PathVariable long id,
                                                @AuthenticationPrincipal UserPrincipal principal) {
        return service.register(id, principal);
    }
}
