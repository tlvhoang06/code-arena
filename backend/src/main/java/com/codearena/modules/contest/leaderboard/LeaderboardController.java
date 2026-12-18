package com.codearena.modules.contest.leaderboard;

import com.codearena.common.api.PageResponse;
import com.codearena.modules.contest.leaderboard.dto.GlobalLeaderboardItemResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Global and per-contest leaderboard endpoints (Task #26, api-contract §8.6–8.7).
 */
@RestController
public class LeaderboardController {

    private final GlobalLeaderboardService globalLeaderboardService;

    public LeaderboardController(GlobalLeaderboardService globalLeaderboardService) {
        this.globalLeaderboardService = globalLeaderboardService;
    }

    @GetMapping("/api/leaderboard")
    public PageResponse<GlobalLeaderboardItemResponse> globalLeaderboard(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        return globalLeaderboardService.getGlobalLeaderboard(page, size);
    }
}
