package com.codearena.modules.contest.leaderboard;

import com.codearena.common.api.ApiException;
import com.codearena.common.api.PageResponse;
import com.codearena.modules.contest.leaderboard.dto.ContestLeaderboardItemResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Per-contest leaderboard query service (Task #26, api-contract §8.7).
 */
@Service
public class ContestLeaderboardService {

    private final ContestLeaderboardQuery query;

    public ContestLeaderboardService(ContestLeaderboardQuery query) {
        this.query = query;
    }

    @Transactional(readOnly = true)
    public PageResponse<ContestLeaderboardItemResponse> getContestLeaderboard(long contestId, int page, int size) {
        LeaderboardPaging.toPageable(page, size);
        if (!query.contestExists(contestId)) {
            throw ApiException.notFound("Contest not found");
        }
        long totalParticipants = query.countParticipants(contestId);
        return LeaderboardPaging.fetchPage(page, size, totalParticipants,
                (limit, offset) -> query.findStandings(contestId, limit, offset));
    }
}
