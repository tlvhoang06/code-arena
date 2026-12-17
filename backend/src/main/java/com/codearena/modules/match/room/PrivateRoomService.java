package com.codearena.modules.match.room;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomKick;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.RoomMode;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.UnauthenticatedPlayerException;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.queue.port.ProblemSelectorPort;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import com.codearena.modules.match.repository.PrivateRoomKickRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import com.codearena.modules.match.room.dto.CreateRoomRequest;
import com.codearena.modules.match.room.dto.RankedConsentResponse;
import com.codearena.modules.match.room.dto.RoomKickResponse;
import com.codearena.modules.match.room.dto.RoomLeaveResponse;
import com.codearena.modules.match.room.dto.RoomReadyResponse;
import com.codearena.modules.match.room.dto.RoomResponse;
import com.codearena.modules.match.room.dto.RoomStartResponse;
import com.codearena.modules.match.room.dto.RoomTopicPayloads;
import com.codearena.modules.match.room.event.RoomTopicMessage;
import com.codearena.modules.match.turnbased.TurnBasedEngine;
import com.codearena.modules.match.turnbased.TurnBasedRules;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Private Room use cases (Task #21 · FR-19, CR-01, api-contract 7.3): create, view, join, leave, kick, ready,
 * ranked consent, start and the 15-minute idle expiry.
 *
 * <p><b>Locks.</b> Every lobby change runs in one transaction that first takes the row lock of the room
 * ({@code SELECT ... FOR UPDATE}) and only then reads its status, so two requests on the same room (two guests
 * joining, a kick racing a ready, a start racing a leave) are serialized and each sees the other's result.
 * Create and join additionally lock the caller's {@code users} row first ({@link PlayerDirectory#lockPlayer}),
 * like queue join does: one user's "occupy" operations are serialized, so the "already busy?" check cannot
 * race with another tab putting the same user into a queue or a second room. Lock order: {@code users} →
 * {@code private_rooms}; the finalizer uses {@code matches} → {@code users} → {@code private_rooms}, and start
 * only inserts a new {@code matches} row, so no cycle is possible.
 *
 * <p><b>Start reuses the match engine.</b> The room creates a {@code PRIVATE_ROOM} match through
 * {@link Match#privateRoomStarted} (state machine of Task #19, Ready Check skipped because both players are
 * ready in the lobby); from then on the match is played, settled and ELO-rated (ranked rooms only) by the
 * engine, and {@code MatchFinalizer} moves the room to FINISHED when the match ends. A {@link RoomMode#TURN_BASED}
 * room (Task #27) creates a {@code TURN_BASED} match instead and opens its first turn in the same transaction
 * ({@link TurnBasedEngine#openFirstTurn}).
 *
 * <p><b>Room codes.</b> Every request that names an unknown code counts as a guess for
 * {@link RoomCodeGuessLimiter} (429 once over the limit). STOMP messages are published as
 * {@link RoomTopicMessage}s and pushed after commit.
 */
@Service
public class PrivateRoomService {

    static final int MAX_CODE_ATTEMPTS = 10;

    static final String ROOM_NOT_FOUND = "Room not found";
    static final String NOT_A_MEMBER = "User is not a member of this room";
    static final String HOST_ONLY = "Only the host can do this";
    static final String KICKED = "User was kicked from this room";
    static final String ACTIVE_MATCH = "User already has an active match";
    static final String ACTIVE_ROOM = "User is already in a private room";
    static final String IN_QUEUE = "User is in matchmaking queue";
    static final String ROOM_STARTED = "Room match has already started";
    static final String PLAYER_BUSY = "A player of this room already has an active match";
    static final String NO_PROBLEM = "No eligible problem is available for this match";
    static final String CODE_COLLISION = "Could not allocate a room code; please retry";

    private final PrivateRoomRepository roomRepository;
    private final PrivateRoomKickRepository kickRepository;
    private final MatchRepository matchRepository;
    private final MatchmakingQueueRepository queueRepository;
    private final PlayerDirectory playerDirectory;
    private final ProblemSelectorPort problemSelector;
    private final RoomCodeGenerator codeGenerator;
    private final RoomCodeGuessLimiter guessLimiter;
    private final TurnBasedEngine turnEngine;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Autowired
    public PrivateRoomService(
            PrivateRoomRepository roomRepository,
            PrivateRoomKickRepository kickRepository,
            MatchRepository matchRepository,
            MatchmakingQueueRepository queueRepository,
            PlayerDirectory playerDirectory,
            ProblemSelectorPort problemSelector,
            RoomCodeGenerator codeGenerator,
            RoomCodeGuessLimiter guessLimiter,
            TurnBasedEngine turnEngine,
            ApplicationEventPublisher eventPublisher
    ) {
        this(roomRepository, kickRepository, matchRepository, queueRepository, playerDirectory, problemSelector,
                codeGenerator, guessLimiter, turnEngine, eventPublisher, Clock.systemUTC());
    }

    PrivateRoomService(
            PrivateRoomRepository roomRepository,
            PrivateRoomKickRepository kickRepository,
            MatchRepository matchRepository,
            MatchmakingQueueRepository queueRepository,
            PlayerDirectory playerDirectory,
            ProblemSelectorPort problemSelector,
            RoomCodeGenerator codeGenerator,
            RoomCodeGuessLimiter guessLimiter,
            TurnBasedEngine turnEngine,
            ApplicationEventPublisher eventPublisher,
            Clock clock
    ) {
        this.roomRepository = roomRepository;
        this.kickRepository = kickRepository;
        this.matchRepository = matchRepository;
        this.queueRepository = queueRepository;
        this.playerDirectory = playerDirectory;
        this.problemSelector = problemSelector;
        this.codeGenerator = codeGenerator;
        this.guessLimiter = guessLimiter;
        this.turnEngine = turnEngine;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    /**
     * {@code POST /api/rooms} (7.3.1): a WAITING room hosted by the caller, with a fresh unique code. A user who
     * is searching in the queue, has an active match or is already in a room gets 409. A TURN_BASED room ignores
     * {@code durationMinutes}: its length comes from the turn rules ({@link TurnBasedRules#MATCH_DURATION_MINUTES}).
     */
    @Transactional
    public RoomResponse create(long userId, CreateRoomRequest request) {
        requireKnownPlayer(playerDirectory.lockPlayer(userId));
        Instant now = clock.instant();
        requireNotBusy(userId, now);

        RoomMode mode = request.modeOrDefault();
        int durationMinutes = mode == RoomMode.TURN_BASED
                ? TurnBasedRules.MATCH_DURATION_MINUTES
                : request.durationOrDefault();
        PrivateRoom room = PrivateRoom.open(newUniqueCode(), userId, mode, durationMinutes,
                request.rankedRequested(), now);
        try {
            return RoomResponse.of(roomRepository.saveAndFlush(room));
        } catch (DataIntegrityViolationException ex) {
            // Another room took the same code between our check and our insert (UNIQUE room_code).
            throw new MatchConflictException(CODE_COLLISION);
        }
    }

    /** {@code GET /api/rooms/{code}} (7.3.2): any authenticated user; an unknown code counts as a guess. */
    @Transactional(readOnly = true)
    public RoomResponse get(String code, long userId, String clientIp) {
        guessLimiter.checkAllowed(userId, clientIp);
        String roomCode = RoomCodeGenerator.normalize(code);
        PrivateRoom room = roomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> missingRoom(userId, clientIp));
        return RoomResponse.of(room);
    }

    /**
     * {@code POST /api/rooms/join} (7.3.3). Guards in order: rate limit (429), unknown code (404), kicked from
     * this room (403), host joining their own room (400), room not WAITING or already full (409), caller busy
     * elsewhere (409). Joining again a room one is already the guest of is a no-op (double click).
     */
    @Transactional
    public RoomResponse join(String code, long userId, String clientIp) {
        guessLimiter.checkAllowed(userId, clientIp);
        PlayerSnapshot guest = requireKnownPlayer(playerDirectory.lockPlayer(userId));
        PrivateRoom room = findForUpdate(code, userId, clientIp);
        if (room.isGuest(userId)) {
            return RoomResponse.of(room);
        }
        if (kickRepository.existsByRoomIdAndUserId(room.getId(), userId)) {
            throw ApiException.forbidden(KICKED);
        }
        room.requireAdmissible(userId);
        Instant now = clock.instant();
        requireNotBusy(userId, now);

        room.admitGuest(userId, now);
        publish(room, RoomTopicPayloads.PLAYER_JOINED,
                new RoomTopicPayloads.PlayerJoined(room.getRoomCode(), userId, guest.displayName()));
        return RoomResponse.of(room);
    }

    /**
     * {@code POST /api/rooms/{code}/leave} (7.3.4). The guest leaving resets the lobby to WAITING; the host
     * leaving closes the room. Not possible once the match started (409). Leaving a room that is already
     * FINISHED/CLOSED changes nothing and succeeds.
     */
    @Transactional
    public RoomLeaveResponse leave(String code, long userId, String clientIp) {
        PrivateRoom room = lockRoom(code, userId, clientIp);
        requireMember(room, userId);
        requireNotStarted(room);
        if (!room.isOpen()) {
            return RoomLeaveResponse.left(room.getRoomCode(), userId, room.getStatus());
        }
        Instant now = clock.instant();
        String role;
        if (room.isHost(userId)) {
            room.close(now);
            role = RoomTopicPayloads.ROLE_HOST;
        } else {
            room.removeGuest(now);
            role = RoomTopicPayloads.ROLE_GUEST;
        }
        publish(room, RoomTopicPayloads.PLAYER_LEFT,
                new RoomTopicPayloads.PlayerLeft(room.getRoomCode(), userId, role, room.getStatus()));
        return RoomLeaveResponse.left(room.getRoomCode(), userId, room.getStatus());
    }

    /**
     * {@code POST /api/rooms/{code}/kick} (7.3.5), host only: the guest is removed and recorded in
     * {@code private_room_kicked_users}, so they can never join this room again.
     */
    @Transactional
    public RoomKickResponse kick(String code, long userId, String clientIp) {
        PrivateRoom room = lockRoom(code, userId, clientIp);
        requireHost(room, userId);
        requireNotStarted(room);
        Instant now = clock.instant();

        long kickedId = room.removeGuest(now);
        kickRepository.save(new PrivateRoomKick(room.getId(), kickedId, now));
        String kickedName = playerDirectory.findPlayer(kickedId).map(PlayerSnapshot::displayName).orElse(null);
        publish(room, RoomTopicPayloads.PLAYER_KICKED,
                new RoomTopicPayloads.PlayerKicked(room.getRoomCode(), kickedId, kickedName, room.getStatus()));
        return RoomKickResponse.kicked(room.getRoomCode(), kickedId);
    }

    /** {@code POST /api/rooms/{code}/ready} (7.3.6): READY exactly when host and guest are both ready. */
    @Transactional
    public RoomReadyResponse ready(String code, long userId, String clientIp, boolean ready) {
        PrivateRoom room = lockRoom(code, userId, clientIp);
        requireMember(room, userId);
        requireNotStarted(room);
        room.setReady(userId, ready, clock.instant());

        RoomReadyResponse result = RoomReadyResponse.of(room);
        publish(room, RoomTopicPayloads.ROOM_READY_UPDATED, result);
        return result;
    }

    /**
     * {@code PATCH /api/rooms/{code}/ranked-consent} (7.3.7): ranked only when both agree; a change of
     * {@code isRanked} resets both ready flags (each player confirms the new configuration again).
     */
    @Transactional
    public RankedConsentResponse rankedConsent(String code, long userId, String clientIp, boolean agreed) {
        PrivateRoom room = lockRoom(code, userId, clientIp);
        requireMember(room, userId);
        requireNotStarted(room);
        room.setRankedConsent(userId, agreed, clock.instant());

        RankedConsentResponse result = RankedConsentResponse.of(room);
        publish(room, RoomTopicPayloads.RANKED_CONSENT_UPDATED, result);
        return result;
    }

    /**
     * {@code POST /api/rooms/{code}/start} (7.3.8), host only, room READY. Creates the IN_PROGRESS match
     * ({@code PRIVATE_ROOM} for a SOLO room, {@code TURN_BASED} with its randomly drawn first turn for a TURN_BASED
     * room; problem chosen by Adaptive Problem Selection, ELO snapshot taken now, {@code is_ranked} from the room)
     * and moves the room to IN_PROGRESS, in one transaction. No eligible problem → 409 and the room stays READY,
     * so the host can try again.
     */
    @Transactional
    public RoomStartResponse start(String code, long userId, String clientIp) {
        PrivateRoom room = lockRoom(code, userId, clientIp);
        requireHost(room, userId);
        requireNotStarted(room);
        if (room.getStatus() != PrivateRoomStatus.READY) {
            throw new MatchConflictException(PrivateRoom.NOT_READY);
        }
        long hostId = room.getHostId();
        long guestId = room.getGuestId();
        // Lobby join already refuses busy users; re-checked here because a match is about to be created.
        if (matchRepository.findActiveMatchOf(hostId).isPresent()
                || matchRepository.findActiveMatchOf(guestId).isPresent()) {
            throw new MatchConflictException(PLAYER_BUSY);
        }

        Map<Long, PlayerSnapshot> players = playerDirectory.findPlayers(List.of(hostId, guestId));
        int hostElo = eloOf(players, hostId);
        int guestElo = eloOf(players, guestId);
        long problemId = problemSelector.selectProblem(hostId, hostElo, guestId, guestElo)
                .orElseThrow(() -> new MatchConflictException(NO_PROBLEM));

        Instant now = clock.instant();
        Match match = matchRepository.saveAndFlush(Match.privateRoomStarted(
                room.getMode().matchMode(), room.getId(), hostId, hostElo, guestId, guestElo, room.isRanked(),
                room.durationSeconds(), problemId, now));
        room.startMatch(now);

        eventPublisher.publishEvent(new MatchTopicMessage(match.getId(), MatchTopicPayloads.MATCH_STARTED,
                new MatchTopicPayloads.MatchStarted(match.getId(), match.getProblemId(), match.getMode(),
                        match.getStartedAt(), match.serverEndTime(), match.getDurationSeconds())));
        if (match.isTurnBased()) {
            // After MATCH_STARTED, so clients hear "started" then "turn 1 is X's" (after-commit order = publish order).
            turnEngine.openFirstTurn(match, now);
        }
        publish(room, RoomTopicPayloads.ROOM_MATCH_STARTED, new RoomTopicPayloads.RoomMatchStarted(
                room.getRoomCode(), match.getId(), match.getMode(), room.getStatus()));
        return RoomStartResponse.started(room.getRoomCode(), match.getId(), room.getStatus());
    }

    /**
     * Closes an open room with no lobby action for 15 minutes ({@code ROOM_EXPIRED}). Re-checks under the row
     * lock, so a room that saw activity after the sweep listed it is left alone.
     *
     * @return {@code true} if this call closed the room
     */
    @Transactional
    public boolean expireIfIdle(long roomId) {
        PrivateRoom room = roomRepository.findByIdForUpdate(roomId).orElse(null);
        Instant now = clock.instant();
        if (room == null || !room.isIdleSince(now.minus(RoomTimingRules.IDLE_TIMEOUT))) {
            return false;
        }
        room.close(now);
        publish(room, RoomTopicPayloads.ROOM_EXPIRED, new RoomTopicPayloads.RoomExpired(
                room.getRoomCode(), room.getStatus(), RoomTopicPayloads.INACTIVITY_TIMEOUT));
        return true;
    }

    // ---------------------------------------------------------------------------------------------

    private String newUniqueCode() {
        for (int attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
            String code = codeGenerator.next();
            if (!roomRepository.existsByRoomCode(code)) {
                return code;
            }
        }
        // ~1e9 codes: ten collisions in a row means something is badly wrong, not bad luck.
        throw new IllegalStateException("No free room code after " + MAX_CODE_ATTEMPTS + " attempts");
    }

    /** Rate-limit check, then the room row lock; an unknown code counts as a guess (404). */
    private PrivateRoom lockRoom(String code, long userId, String clientIp) {
        guessLimiter.checkAllowed(userId, clientIp);
        return findForUpdate(code, userId, clientIp);
    }

    private PrivateRoom findForUpdate(String code, long userId, String clientIp) {
        return roomRepository.findByRoomCodeForUpdate(RoomCodeGenerator.normalize(code))
                .orElseThrow(() -> missingRoom(userId, clientIp));
    }

    private ApiException missingRoom(long userId, String clientIp) {
        guessLimiter.recordMiss(userId, clientIp);
        return ApiException.notFound(ROOM_NOT_FOUND);
    }

    private void requireNotBusy(long userId, Instant now) {
        if (matchRepository.findActiveMatchOf(userId).isPresent()) {
            throw new MatchConflictException(ACTIVE_MATCH);
        }
        if (roomRepository.findActiveRoomOf(userId).isPresent()) {
            throw new MatchConflictException(ACTIVE_ROOM);
        }
        boolean searching = queueRepository.findByUserId(userId)
                .filter(entry -> entry.isSearching() && now.isBefore(entry.getExpiresAt()))
                .isPresent();
        if (searching) {
            throw new MatchConflictException(IN_QUEUE);
        }
    }

    private static void requireMember(PrivateRoom room, long userId) {
        if (!room.isMember(userId)) {
            throw ApiException.forbidden(NOT_A_MEMBER);
        }
    }

    private static void requireHost(PrivateRoom room, long userId) {
        requireMember(room, userId);
        if (!room.isHost(userId)) {
            throw ApiException.forbidden(HOST_ONLY);
        }
    }

    private static void requireNotStarted(PrivateRoom room) {
        if (room.getStatus() == PrivateRoomStatus.IN_PROGRESS) {
            throw new MatchConflictException(ROOM_STARTED);
        }
    }

    private static PlayerSnapshot requireKnownPlayer(Optional<PlayerSnapshot> player) {
        return player.orElseThrow(() -> new UnauthenticatedPlayerException("Authenticated user no longer exists"));
    }

    private static int eloOf(Map<Long, PlayerSnapshot> players, long userId) {
        PlayerSnapshot player = players.get(userId);
        if (player == null || player.eloRating() == null) {
            throw new IllegalStateException("Player " + userId + " not found; cannot start the room match");
        }
        return player.eloRating();
    }

    private void publish(PrivateRoom room, String type, Object payload) {
        eventPublisher.publishEvent(new RoomTopicMessage(room.getRoomCode(), type, payload));
    }
}
