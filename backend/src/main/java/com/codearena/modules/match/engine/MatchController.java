package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.dto.FinishRequest;
import com.codearena.modules.match.engine.dto.FinishResponse;
import com.codearena.modules.match.engine.dto.HeartbeatResponse;
import com.codearena.modules.match.engine.dto.MatchDetailResponse;
import com.codearena.modules.match.engine.dto.ReadyResponse;
import com.codearena.modules.match.engine.dto.TabLeaveRequest;
import com.codearena.modules.match.engine.dto.TabLeaveResponse;
import com.codearena.modules.match.queue.CurrentUserProvider;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Match lifecycle REST API (api-contract 7.2). Authenticated; the player/ADMIN checks are done by the
 * services. The literal routes of the queue ({@code /queue/*}, {@code /active}) take precedence over
 * {@code /{id}}.
 */
@RestController
@RequestMapping("/api/matches")
public class MatchController {

    private final MatchLifecycleService lifecycleService;
    private final MatchFinalizer matchFinalizer;
    private final TransientFailureRetry retry;
    private final CurrentUserProvider currentUserProvider;

    public MatchController(
            MatchLifecycleService lifecycleService,
            MatchFinalizer matchFinalizer,
            TransientFailureRetry retry,
            CurrentUserProvider currentUserProvider
    ) {
        this.lifecycleService = lifecycleService;
        this.matchFinalizer = matchFinalizer;
        this.retry = retry;
        this.currentUserProvider = currentUserProvider;
    }

    @GetMapping("/{id}")
    public MatchDetailResponse get(@PathVariable("id") long id) {
        return lifecycleService.getMatch(id, currentUserProvider.currentUserId(), currentUserProvider.isAdmin());
    }

    @PostMapping("/{id}/ready")
    public ReadyResponse ready(@PathVariable("id") long id) {
        return lifecycleService.ready(id, currentUserProvider.currentUserId());
    }

    @PostMapping("/{id}/heartbeat")
    public HeartbeatResponse heartbeat(@PathVariable("id") long id) {
        return lifecycleService.heartbeat(id, currentUserProvider.currentUserId());
    }

    @PostMapping("/{id}/tab-leave")
    public TabLeaveResponse tabLeave(@PathVariable("id") long id, @Valid @RequestBody TabLeaveRequest request) {
        return lifecycleService.tabLeave(id, currentUserProvider.currentUserId(), request.action());
    }

    /**
     * Testing/operations only (api-contract 7.2.5): in play, matches are finished by the server itself
     * ({@link MatchFinalizer#settle}). Every role other than ADMIN gets 403. A deadlock or lost connection
     * is retried (at most 3 times); a business error such as {@code 400 "Match already completed"} never is.
     */
    @PostMapping("/{id}/finish")
    @PreAuthorize("hasRole('ADMIN')")
    public FinishResponse finish(@PathVariable("id") long id, @Valid @RequestBody FinishRequest request) {
        return retry.execute("finish match " + id,
                () -> matchFinalizer.finishByAdmin(id, request.outcome(), request.reason()));
    }
}
