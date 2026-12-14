package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.dto.HeartbeatResponse;
import com.codearena.modules.match.engine.dto.MatchDetailResponse;
import com.codearena.modules.match.engine.dto.MatchPlayerView;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.dto.ReadyResponse;
import com.codearena.modules.match.engine.dto.TabAction;
import com.codearena.modules.match.engine.dto.TabLeaveResponse;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.queue.port.ProblemSelectorPort;
import com.codearena.modules.match.repository.MatchRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Player-facing use cases of the 1vs1 match lifecycle (Task #19 · GĐ-01, api-contract 7.2): read a match,
 * Ready Check, heartbeat and tab-leave. Ending a match is delegated to {@link MatchFinalizer}.
 *
 * <p>Access rule shared by every endpoint: unknown match → 404, caller not one of the two players → 403
 * (reading is also allowed to ADMIN), wrong status → 409.
 */
@Service
public class MatchLifecycleService {

    static final String NOT_IN_READY_CHECK = "Match is not in Ready Check";
    static final String READY_CHECK_EXPIRED = "Ready check has expired";
    static final String NOT_IN_PROGRESS = "Match is not in progress";

    private final MatchRepository matchRepository;
    private final PlayerDirectory playerDirectory;
    private final ProblemSelectorPort problemSelector;
    private final MatchFinalizer matchFinalizer;
    private final MatchPresenceTracker presenceTracker;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Autowired
    public MatchLifecycleService(
            MatchRepository matchRepository,
            PlayerDirectory playerDirectory,
            ProblemSelectorPort problemSelector,
            MatchFinalizer matchFinalizer,
            MatchPresenceTracker presenceTracker,
            ApplicationEventPublisher eventPublisher
    ) {
        this(matchRepository, playerDirectory, problemSelector, matchFinalizer, presenceTracker, eventPublisher,
                Clock.systemUTC());
    }

    MatchLifecycleService(
            MatchRepository matchRepository,
            PlayerDirectory playerDirectory,
            ProblemSelectorPort problemSelector,
            MatchFinalizer matchFinalizer,
            MatchPresenceTracker presenceTracker,
            ApplicationEventPublisher eventPublisher,
            Clock clock
    ) {
        this.matchRepository = matchRepository;
        this.playerDirectory = playerDirectory;
        this.problemSelector = problemSelector;
        this.matchFinalizer = matchFinalizer;
        this.presenceTracker = presenceTracker;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    /** {@code GET /api/matches/{id}}: players of the match or ADMIN. */
    @Transactional(readOnly = true)
    public MatchDetailResponse getMatch(long matchId, long userId, boolean admin) {
        Match match = matchRepository.findById(matchId).orElseThrow(MatchExceptions::notFound);
        if (!admin && !match.involves(userId)) {
            throw MatchExceptions.notParticipant();
        }
        Map<Long, PlayerSnapshot> players = playerDirectory.findPlayers(
                List.of(match.getPlayerAId(), match.getPlayerBId()));
        boolean revealed = match.getStatus() != MatchStatus.MATCHING && match.getStatus() != MatchStatus.READY;
        return new MatchDetailResponse(
                match.getId(),
                match.getMode(),
                match.isRanked(),
                match.getStatus(),
                playerView(match, match.getPlayerAId(), players),
                playerView(match, match.getPlayerBId(), players),
                // The problem is only revealed once both players are ready (MATCH_STARTED).
                revealed ? match.getProblemId() : null,
                match.getPrivateRoomId(),
                match.getWinnerId(),
                match.getOutcome(),
                match.isEloApplied(),
                match.getDurationSeconds(),
                // Only meaningful during the Ready Check (api-contract 7.2.1 shows null once started).
                match.getStatus() == MatchStatus.READY ? match.getReadyDeadlineAt() : null,
                match.getStartedAt(),
                match.getEndedAt(),
                match.getCreatedAt()
        );
    }

    /**
     * {@code POST /api/matches/{id}/ready} (api-contract 7.2.2), under the match row lock so the two
     * players' calls are serialized and exactly one of them starts the match.
     *
     * <p>When the second player confirms: READY → IN_PROGRESS, {@code started_at = now} and the problem is
     * revealed. If the queue could not choose a problem at pairing time it is chosen now; if there is still
     * none, the match is CANCELLED ({@code NO_PROBLEM_AVAILABLE}) instead of starting without a problem.
     * A Ready Check past its deadline is refused (409); the scheduler cancels it.
     */
    @Transactional
    public ReadyResponse ready(long matchId, long userId) {
        Match match = matchRepository.findByIdForUpdate(matchId).orElseThrow(MatchExceptions::notFound);
        requirePlayer(match, userId);
        if (match.getStatus() != MatchStatus.READY) {
            throw new MatchConflictException(NOT_IN_READY_CHECK);
        }
        Instant now = clock.instant();
        if (match.getReadyDeadlineAt() != null && !now.isBefore(match.getReadyDeadlineAt())) {
            throw new MatchConflictException(READY_CHECK_EXPIRED);
        }

        boolean bothReady = match.markReady(userId);
        publish(match, MatchTopicPayloads.PLAYER_READY,
                new MatchTopicPayloads.PlayerReady(match.getId(), userId, true, bothReady));
        if (bothReady) {
            startOrCancel(match, now);
        }
        return new ReadyResponse(match.getId(), userId, true, bothReady, match.getReadyDeadlineAt());
    }

    /**
     * {@code POST /api/matches/{id}/heartbeat} (api-contract 7.2.3). Only reads the match; the heartbeat
     * itself is kept in memory by {@link MatchPresenceTracker}.
     */
    @Transactional(readOnly = true)
    public HeartbeatResponse heartbeat(long matchId, long userId) {
        Match match = loadInProgressForPlayer(matchId, userId);
        Instant now = clock.instant();
        presenceTracker.heartbeat(match.getId(), userId, now);
        return new HeartbeatResponse(match.getId(), userId, now);
    }

    /**
     * {@code POST /api/matches/{id}/tab-leave} (api-contract 7.2.4). {@code LEAVE} starts the 30s countdown
     * and warns the opponent ({@code TAB_LEAVE_WARNING}); {@code RETURN} clears it.
     */
    @Transactional(readOnly = true)
    public TabLeaveResponse tabLeave(long matchId, long userId, TabAction action) {
        Match match = loadInProgressForPlayer(matchId, userId);
        Instant now = clock.instant();
        if (action == TabAction.LEAVE) {
            Instant leftAt = presenceTracker.tabLeft(match.getId(), userId, now);
            publish(match, MatchTopicPayloads.TAB_LEAVE_WARNING, new MatchTopicPayloads.TabLeaveWarning(
                    match.getId(), userId, leftAt.plus(MatchTimingRules.TAB_LEAVE_FORFEIT_AFTER)));
        } else {
            presenceTracker.tabReturned(match.getId(), userId);
        }
        return new TabLeaveResponse(match.getId(), userId, action, now);
    }

    private void startOrCancel(Match match, Instant now) {
        Long problemId = match.getProblemId();
        if (problemId == null) {
            problemId = problemSelector.selectProblem(
                    match.getPlayerAId(), match.getPlayerAEloBefore(),
                    match.getPlayerBId(), match.getPlayerBEloBefore()
            ).orElse(null);
        }
        if (problemId == null) {
            matchFinalizer.cancel(match, MatchCancelReason.NO_PROBLEM_AVAILABLE, now);
            return;
        }
        match.start(problemId, now);
        publish(match, MatchTopicPayloads.MATCH_STARTED, new MatchTopicPayloads.MatchStarted(
                match.getId(),
                match.getProblemId(),
                match.getMode(),
                match.getStartedAt(),
                match.serverEndTime(),
                match.getDurationSeconds()
        ));
    }

    private Match loadInProgressForPlayer(long matchId, long userId) {
        Match match = matchRepository.findById(matchId).orElseThrow(MatchExceptions::notFound);
        requirePlayer(match, userId);
        if (match.getStatus() != MatchStatus.IN_PROGRESS) {
            throw new MatchConflictException(NOT_IN_PROGRESS);
        }
        return match;
    }

    private static void requirePlayer(Match match, long userId) {
        if (!match.involves(userId)) {
            throw MatchExceptions.notParticipant();
        }
    }

    private static MatchPlayerView playerView(Match match, long playerId, Map<Long, PlayerSnapshot> players) {
        PlayerSnapshot player = players.get(playerId);
        int eloBefore = match.eloBeforeOf(playerId);
        return new MatchPlayerView(
                playerId,
                player != null ? player.displayName() : null,
                player != null ? player.eloRating() : eloBefore,
                eloBefore,
                match.isReady(playerId)
        );
    }

    private void publish(Match match, String type, Object payload) {
        eventPublisher.publishEvent(new MatchTopicMessage(match.getId(), type, payload));
    }
}
