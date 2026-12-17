package com.codearena.modules.match.turnbased;

import com.codearena.modules.match.queue.CurrentUserProvider;
import com.codearena.modules.match.turnbased.dto.MatchTurnsResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Turn-based REST API (api-contract 7.4). Authenticated; the player/ADMIN check is done by the service. Turns
 * change on the server only (verdicts and deadlines), so there is no write endpoint: submissions go through
 * {@code POST /api/submissions}.
 */
@RestController
@RequestMapping("/api/matches")
public class TurnBasedController {

    private final TurnQueryService turnQueryService;
    private final CurrentUserProvider currentUserProvider;

    public TurnBasedController(TurnQueryService turnQueryService, CurrentUserProvider currentUserProvider) {
        this.turnQueryService = turnQueryService;
        this.currentUserProvider = currentUserProvider;
    }

    @GetMapping("/{id}/turns")
    public MatchTurnsResponse turns(@PathVariable("id") long id) {
        return turnQueryService.getTurns(id, currentUserProvider.currentUserId(), currentUserProvider.isAdmin());
    }
}
