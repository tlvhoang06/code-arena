package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.queue.dto.ActiveMatchView;
import com.codearena.modules.match.queue.dto.ActiveRoomView;
import com.codearena.modules.match.queue.dto.ActiveSessionResponse;
import com.codearena.modules.match.queue.dto.OpponentView;
import com.codearena.modules.match.queue.dto.QueueJoinResponse;
import com.codearena.modules.match.queue.dto.QueueLeaveResponse;
import com.codearena.modules.match.queue.dto.QueueStatusResponse;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;

/**
 * Use cases behind {@code /api/matches/queue/*} and {@code /api/matches/active}.
 */
@Service
public class MatchmakingQueueService {

    /** {@code private_rooms.mode} does not exist in V2; V3 (api-contract 1.9) will default it to SOLO. */
    static final String DEFAULT_ROOM_MODE = "SOLO";

    private static final Logger log = LoggerFactory.getLogger(MatchmakingQueueService.class);

    private final QueueRegistrar queueRegistrar;
    private final MatchmakingEngine matchmakingEngine;
    private final MatchmakingQueueRepository queueRepository;
    private final MatchRepository matchRepository;
    private final PrivateRoomRepository privateRoomRepository;
    private final PlayerDirectory playerDirectory;
    private final Clock clock;

    @Autowired
    public MatchmakingQueueService(
            QueueRegistrar queueRegistrar,
            MatchmakingEngine matchmakingEngine,
            MatchmakingQueueRepository queueRepository,
            MatchRepository matchRepository,
            PrivateRoomRepository privateRoomRepository,
            PlayerDirectory playerDirectory
    ) {
        this(queueRegistrar, matchmakingEngine, queueRepository, matchRepository, privateRoomRepository,
                playerDirectory, Clock.systemUTC());
    }

    MatchmakingQueueService(
            QueueRegistrar queueRegistrar,
            MatchmakingEngine matchmakingEngine,
            MatchmakingQueueRepository queueRepository,
            MatchRepository matchRepository,
            PrivateRoomRepository privateRoomRepository,
            PlayerDirectory playerDirectory,
            Clock clock
    ) {
        this.queueRegistrar = queueRegistrar;
        this.matchmakingEngine = matchmakingEngine;
        this.queueRepository = queueRepository;
        this.matchRepository = matchRepository;
        this.privateRoomRepository = privateRoomRepository;
        this.playerDirectory = playerDirectory;
        this.clock = clock;
    }

    /**
     * Two transactions on purpose: (1) register the entry and commit, (2) run one matching sweep.
     * If (2) fails the user simply stays SEARCHING and the scheduler retries within ~1s.
     */
    public QueueJoinResponse join(long userId) {
        Instant now = clock.instant();
        MatchmakingQueueEntry entry = queueRegistrar.register(userId, now);

        Long matchId = null;
        try {
            matchId = matchmakingEngine.pairPlayers().matchIdFor(userId).orElse(null);
        } catch (RuntimeException ex) {
            log.warn("Immediate matching after join failed for user {}; the scheduler will retry", userId, ex);
        }

        return new QueueJoinResponse(
                entry.getId(),
                userId,
                entry.getEloRating(),
                entry.getCurrentTolerance(),
                matchId != null ? QueueStatus.MATCHED : QueueStatus.SEARCHING,
                entry.getJoinedAt(),
                entry.getExpiresAt(),
                matchId
        );
    }

    /**
     * Idempotent: only a SEARCHING row changes (→ CANCELLED). MATCHED rows are left untouched because
     * the match already exists (Ready Check handles it); a missing row is not an error.
     */
    @Transactional
    public QueueLeaveResponse leave(long userId) {
        queueRepository.findByUserIdForUpdate(userId)
                .filter(MatchmakingQueueEntry::isSearching)
                .ifPresent(entry -> entry.setStatus(QueueStatus.CANCELLED));
        return QueueLeaveResponse.of(userId);
    }

    @Transactional(readOnly = true)
    public QueueStatusResponse getStatus(long userId) {
        Instant now = clock.instant();
        return queueRepository.findByUserId(userId)
                .map(entry -> toStatus(entry, now))
                .orElseGet(QueueStatusResponse::notInQueue);
    }

    @Transactional(readOnly = true)
    public ActiveSessionResponse getActive(long userId) {
        ActiveMatchView match = matchRepository.findActiveMatchOf(userId)
                .map(found -> toActiveMatch(found, userId))
                .orElse(null);
        ActiveRoomView room = privateRoomRepository.findActiveRoomOf(userId)
                .map(found -> toActiveRoom(found, userId))
                .orElse(null);
        return new ActiveSessionResponse(match, room, clock.instant());
    }

    private QueueStatusResponse toStatus(MatchmakingQueueEntry entry, Instant now) {
        return switch (entry.getStatus()) {
            case SEARCHING -> {
                if (!now.isBefore(entry.getExpiresAt())) {
                    // Past 3 minutes; the scheduler flips the row to EXPIRED on its next tick.
                    yield QueueStatusResponse.expired();
                }
                long waited = EloPairingPolicy.waitedSeconds(entry.getJoinedAt(), now);
                yield QueueStatusResponse.searching(
                        entry.getId(),
                        entry.getEloRating(),
                        EloPairingPolicy.toleranceFor(waited),
                        entry.getJoinedAt(),
                        entry.getExpiresAt(),
                        waited
                );
            }
            case MATCHED -> matchRepository
                    .findByPlayerAndModeCreatedSince(entry.getUserId(), MatchMode.SOLO_RANKED, entry.getJoinedAt())
                    .stream()
                    .findFirst()
                    .filter(match -> MatchStatus.ACTIVE.contains(match.getStatus()))
                    .map(match -> QueueStatusResponse.matched(
                            match.getId(), match.getStatus(), match.getReadyDeadlineAt()))
                    .orElseGet(QueueStatusResponse::notInQueue);
            case EXPIRED -> QueueStatusResponse.expired();
            case CANCELLED -> QueueStatusResponse.notInQueue();
        };
    }

    private ActiveMatchView toActiveMatch(Match match, long userId) {
        long opponentId = match.opponentOf(userId);
        OpponentView opponent = playerDirectory.findPlayer(opponentId)
                .map(OpponentView::of)
                .orElseGet(() -> new OpponentView(opponentId, null, match.eloBeforeOf(opponentId)));
        boolean started = match.getStatus() == MatchStatus.IN_PROGRESS;
        Instant serverEndTime = match.getStartedAt() != null
                ? match.getStartedAt().plusSeconds(match.getDurationSeconds())
                : null;
        return new ActiveMatchView(
                match.getId(),
                match.getMode(),
                match.isRanked(),
                match.getStatus(),
                opponent,
                // The problem is only revealed once the match has started (both players ready).
                started ? match.getProblemId() : null,
                match.getReadyDeadlineAt(),
                match.getStartedAt(),
                serverEndTime
        );
    }

    private ActiveRoomView toActiveRoom(PrivateRoom room, long userId) {
        Long matchId = room.getStatus() == PrivateRoomStatus.IN_PROGRESS
                ? matchRepository.findFirstByPrivateRoomIdAndStatusInOrderByCreatedAtDesc(room.getId(), MatchStatus.ACTIVE)
                        .map(Match::getId)
                        .orElse(null)
                : null;
        return new ActiveRoomView(
                room.getRoomCode(),
                room.isHost(userId) ? "HOST" : "GUEST",
                room.getStatus(),
                DEFAULT_ROOM_MODE,
                matchId
        );
    }
}
