package com.codearena.modules.contest.leaderboard;

import com.codearena.common.api.ApiException;
import com.codearena.common.api.PageResponse;
import com.codearena.modules.contest.leaderboard.dto.ContestLeaderboardItemResponse;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads.ContestLeaderboardUpdated;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads.TopEntry;
import com.codearena.modules.contest.leaderboard.dto.ContestTopicPayloads.UpdatedEntry;
import com.codearena.modules.contest.leaderboard.event.ContestLeaderboardUpdatedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * Per-contest leaderboard query and STOMP update service (Task #26, api-contract §8.7 & §9.4).
 */
@Service
public class ContestLeaderboardService implements ContestLeaderboardPort {

    private static final Logger log = LoggerFactory.getLogger(ContestLeaderboardService.class);

    private final ContestLeaderboardQuery query;
    private final ApplicationEventPublisher eventPublisher;

    public ContestLeaderboardService(
            ContestLeaderboardQuery query,
            ApplicationEventPublisher eventPublisher
    ) {
        this.query = query;
        this.eventPublisher = eventPublisher;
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

    @Override
    @Transactional(readOnly = true)
    public Optional<Integer> findParticipantRank(long contestId, long userId) {
        return query.findParticipantStanding(contestId, userId)
                .map(standing -> Math.toIntExact(standing.rank()));
    }

    @Override
    public void publishScoreUpdate(long contestId, long userId, Integer previousRank) {
        // Defer all snapshot queries to AFTER_COMMIT so concurrent score updates are committed first
        // and any query error in notification building can never mark the caller's transaction rollback-only.
        eventPublisher.publishEvent(new ContestLeaderboardUpdatedEvent(contestId, userId, previousRank));
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW, readOnly = true)
    public Optional<ContestLeaderboardUpdated> buildUpdatePayload(long contestId, long userId, Integer previousRank) {
        Optional<ContestLeaderboardItemResponse> updatedStanding = query.findParticipantStanding(contestId, userId);
        if (updatedStanding.isEmpty()) {
            log.warn("Cannot publish contest leaderboard update: user {} is not registered in contest {}",
                    userId, contestId);
            return Optional.empty();
        }

        ContestLeaderboardItemResponse current = updatedStanding.get();
        long totalParticipants = query.countParticipants(contestId);
        List<TopEntry> topEntries = query.findStandings(contestId, ContestTopicPayloads.DEFAULT_TOP_N, 0)
                .stream()
                .map(TopEntry::from)
                .toList();

        boolean shouldRefetch = shouldRefetch(current.rank(), previousRank);
        return Optional.of(new ContestLeaderboardUpdated(
                contestId,
                UpdatedEntry.from(current, previousRank),
                ContestTopicPayloads.DEFAULT_TOP_N,
                topEntries,
                totalParticipants,
                shouldRefetch
        ));
    }

    static boolean shouldRefetch(long currentRank, Integer previousRank) {
        // A brand-new entry (previousRank == null) entering at rank R shifts everyone at R..N down by 1.
        return previousRank == null
                || currentRank > ContestTopicPayloads.DEFAULT_TOP_N
                || previousRank > ContestTopicPayloads.DEFAULT_TOP_N;
    }
}
