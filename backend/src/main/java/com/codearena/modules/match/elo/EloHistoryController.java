package com.codearena.modules.match.elo;

import com.codearena.common.api.PageResponse;
import com.codearena.modules.match.elo.dto.EloHistoryItemResponse;
import com.codearena.modules.match.queue.CurrentUserProvider;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * {@code GET /api/users/me/elo-history} (api-contract 7.2.6). The path lives under {@code /api/users} but the
 * data is the match module's {@code elo_history}, so the endpoint belongs to this module. Any authenticated
 * role; a user only ever sees their own history.
 */
@RestController
public class EloHistoryController {

    private final EloHistoryService eloHistoryService;
    private final CurrentUserProvider currentUserProvider;

    public EloHistoryController(EloHistoryService eloHistoryService, CurrentUserProvider currentUserProvider) {
        this.eloHistoryService = eloHistoryService;
        this.currentUserProvider = currentUserProvider;
    }

    @GetMapping("/api/users/me/elo-history")
    public PageResponse<EloHistoryItemResponse> myEloHistory(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort
    ) {
        return eloHistoryService.historyOf(currentUserProvider.currentUserId(), page, size, sort);
    }
}
