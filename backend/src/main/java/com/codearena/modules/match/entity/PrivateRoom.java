package com.codearena.modules.match.entity;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.exception.MatchConflictException;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * One row of {@code private_rooms} and the lobby state machine of a Private Room (CR-01, api-contract 7.3):
 *
 * <pre>
 *            guest join                    hostReady &amp;&amp; guestReady
 * (open) ──▶ WAITING ───────────────────────────────────────────▶ READY
 *              ▲   one side un-ready / guest leaves or is kicked /   │
 *              └── isRanked changes (both ready flags reset) ────────┤ host start
 *                                                                    ▼
 * WAITING | READY ──(host leaves | 15 min idle)──▶ CLOSED    IN_PROGRESS ──(match ends)──▶ FINISHED
 * </pre>
 *
 * <p>Every lobby change goes through a method of this class, which checks the current status (wrong status →
 * 409) and refreshes {@code last_activity_at}. Callers hold the row lock
 * ({@code PrivateRoomRepository#findByRoomCodeForUpdate}) so two requests on the same room are serialized.
 *
 * <p><b>Ranked consent.</b> {@code is_ranked} is only {@code true} while <i>both</i> players agree. Whenever it
 * flips, both ready flags are cleared and the room goes back to WAITING: each player must confirm the new
 * configuration before the host can start.
 */
@Entity
@Table(name = "private_rooms")
public class PrivateRoom {

    public static final int DEFAULT_DURATION_MINUTES = 30;
    public static final int MIN_DURATION_MINUTES = 5;
    public static final int MAX_DURATION_MINUTES = 120;

    public static final String HOST_SELF_JOIN = "Host cannot join their own room";
    public static final String NOT_OPEN = "Room is not open for changes";
    public static final String ROOM_FULL = "Room already has a guest";
    public static final String NO_GUEST = "Room has no guest yet";
    public static final String NOTHING_TO_KICK = "Room has no guest to kick";
    public static final String NOT_READY = "Room is not ready: both players must be ready";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "room_code", nullable = false, unique = true, length = 6)
    private String roomCode;

    @Column(name = "host_id", nullable = false)
    private Long hostId;

    @Column(name = "guest_id")
    private Long guestId;

    @Column(name = "is_ranked", nullable = false)
    private boolean ranked;

    @Column(name = "host_ranked_agreed", nullable = false)
    private boolean hostRankedAgreed;

    @Column(name = "guest_ranked_agreed", nullable = false)
    private boolean guestRankedAgreed;

    @Column(name = "host_ready", nullable = false)
    private boolean hostReady;

    @Column(name = "guest_ready", nullable = false)
    private boolean guestReady;

    /** {@code private_rooms.mode}, added by V6 (Task #27); rooms created before it are SOLO. */
    @Enumerated(EnumType.STRING)
    @Column(name = "mode", nullable = false, length = 20)
    private RoomMode mode = RoomMode.SOLO;

    @Column(name = "duration_minutes", nullable = false)
    private Integer durationMinutes = DEFAULT_DURATION_MINUTES;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private PrivateRoomStatus status = PrivateRoomStatus.WAITING;

    @Column(name = "last_activity_at", nullable = false)
    private Instant lastActivityAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected PrivateRoom() {
        // JPA
    }

    /** A WAITING room with default settings; used as test data. Business code uses {@link #open}. */
    public PrivateRoom(String roomCode, Long hostId, Instant now) {
        this.roomCode = roomCode;
        this.hostId = hostId;
        this.lastActivityAt = now;
        this.createdAt = now;
    }

    /** A new WAITING {@link RoomMode#SOLO SOLO} room; see {@link #open(String, long, RoomMode, int, boolean, Instant)}. */
    public static PrivateRoom open(String roomCode, long hostId, int durationMinutes, boolean hostWantsRanked,
                                   Instant now) {
        return open(roomCode, hostId, RoomMode.SOLO, durationMinutes, hostWantsRanked, now);
    }

    /**
     * A new WAITING room hosted by {@code hostId} (api-contract 7.3.1). {@code is_ranked} always starts
     * {@code false}: asking for a ranked room only records the host's consent, the guest still has to agree.
     * The mode is fixed for the life of the room.
     */
    public static PrivateRoom open(String roomCode, long hostId, RoomMode mode, int durationMinutes,
                                   boolean hostWantsRanked, Instant now) {
        if (mode == null) {
            throw new IllegalArgumentException("A room needs a mode");
        }
        if (durationMinutes < MIN_DURATION_MINUTES || durationMinutes > MAX_DURATION_MINUTES) {
            throw ApiException.badRequest("durationMinutes must be between " + MIN_DURATION_MINUTES
                    + " and " + MAX_DURATION_MINUTES);
        }
        PrivateRoom room = new PrivateRoom(roomCode, hostId, now);
        room.mode = mode;
        room.durationMinutes = durationMinutes;
        room.hostRankedAgreed = hostWantsRanked;
        room.ranked = false;
        return room;
    }

    // ---------------------------------------------------------------------------------------------
    // Lobby state machine (Task #21)
    // ---------------------------------------------------------------------------------------------

    /**
     * Checks that {@code userId} could join now, without changing anything: the host cannot join their own
     * room (400); the room must be WAITING (409) and have no guest yet (409).
     */
    public void requireAdmissible(long userId) {
        if (isHost(userId)) {
            throw ApiException.badRequest(HOST_SELF_JOIN);
        }
        if (status != PrivateRoomStatus.WAITING) {
            throw new MatchConflictException(NOT_OPEN);
        }
        if (guestId != null) {
            throw new MatchConflictException(ROOM_FULL);
        }
    }

    /** Guest joins a WAITING room that has no guest yet. Both ready flags start {@code false}. */
    public void admitGuest(long userId, Instant now) {
        requireAdmissible(userId);
        guestId = userId;
        guestRankedAgreed = false;
        hostReady = false;
        guestReady = false;
        touch(now);
    }

    /**
     * Host or guest toggles "ready" (api-contract 7.3.6). The room is READY exactly when both are ready.
     */
    public void setReady(long userId, boolean ready, Instant now) {
        requireOpen();
        if (guestId == null) {
            throw new MatchConflictException(NO_GUEST);
        }
        if (isHost(userId)) {
            hostReady = ready;
        } else {
            requireGuest(userId);
            guestReady = ready;
        }
        status = hostReady && guestReady ? PrivateRoomStatus.READY : PrivateRoomStatus.WAITING;
        touch(now);
    }

    /**
     * Host or guest agrees/refuses a ranked match (api-contract 7.3.7). {@code is_ranked} becomes
     * {@code host_ranked_agreed && guest_ranked_agreed}; when that value changes, both ready flags are reset
     * and the room goes back to WAITING.
     *
     * @return {@code true} if {@code is_ranked} changed
     */
    public boolean setRankedConsent(long userId, boolean agreed, Instant now) {
        requireOpen();
        if (isHost(userId)) {
            hostRankedAgreed = agreed;
        } else {
            requireGuest(userId);
            guestRankedAgreed = agreed;
        }
        boolean changed = updateRanked();
        if (changed) {
            resetReady();
        }
        touch(now);
        return changed;
    }

    /**
     * The guest leaves or is kicked (api-contract 7.3.4 / 7.3.5): the guest's consent and readiness are
     * dropped, the host must confirm "ready" again and the room is unranked and WAITING.
     *
     * @return id of the removed guest
     */
    public long removeGuest(Instant now) {
        requireOpen();
        if (guestId == null) {
            throw ApiException.badRequest(NOTHING_TO_KICK);
        }
        long removed = guestId;
        guestId = null;
        guestRankedAgreed = false;
        updateRanked();
        resetReady();
        touch(now);
        return removed;
    }

    /** The host leaves (or the room expired): WAITING/READY → CLOSED. */
    public void close(Instant now) {
        requireOpen();
        status = PrivateRoomStatus.CLOSED;
        touch(now);
    }

    /** Host starts the match: READY → IN_PROGRESS. */
    public void startMatch(Instant now) {
        if (status != PrivateRoomStatus.READY) {
            throw new MatchConflictException(NOT_READY);
        }
        status = PrivateRoomStatus.IN_PROGRESS;
        touch(now);
    }

    /**
     * The room's match reached a terminal status (finished or cancelled): IN_PROGRESS → FINISHED. Called by
     * {@code MatchFinalizer} inside the transaction that ends the match.
     *
     * @return {@code true} if the room changed; {@code false} if it was not IN_PROGRESS
     */
    public boolean finishMatch(Instant now) {
        if (status != PrivateRoomStatus.IN_PROGRESS) {
            return false;
        }
        status = PrivateRoomStatus.FINISHED;
        touch(now);
        return true;
    }

    /** Lobby still open: players can join, leave, toggle ready/consent and start. */
    public boolean isOpen() {
        return PrivateRoomStatus.OPEN.contains(status);
    }

    /** Open and without any lobby action since {@code cutoff} (inclusive): due for the 15-minute expiry. */
    public boolean isIdleSince(Instant cutoff) {
        return isOpen() && !lastActivityAt.isAfter(cutoff);
    }

    public boolean isHost(long userId) {
        return hostId != null && hostId == userId;
    }

    public boolean isGuest(long userId) {
        return guestId != null && guestId == userId;
    }

    public boolean isMember(long userId) {
        return isHost(userId) || isGuest(userId);
    }

    public int durationSeconds() {
        return durationMinutes * 60;
    }

    private boolean updateRanked() {
        boolean before = ranked;
        ranked = hostRankedAgreed && guestRankedAgreed;
        return before != ranked;
    }

    private void resetReady() {
        hostReady = false;
        guestReady = false;
        status = PrivateRoomStatus.WAITING;
    }

    private void requireOpen() {
        if (!isOpen()) {
            throw new MatchConflictException(NOT_OPEN);
        }
    }

    private void requireGuest(long userId) {
        if (!isGuest(userId)) {
            throw new IllegalArgumentException("User " + userId + " is not a member of room " + roomCode);
        }
    }

    private void touch(Instant now) {
        lastActivityAt = now;
    }

    // ---------------------------------------------------------------------------------------------
    // Accessors. setGuestId/setStatus only build test data; business code uses the methods above.
    // ---------------------------------------------------------------------------------------------

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getRoomCode() {
        return roomCode;
    }

    public Long getHostId() {
        return hostId;
    }

    public Long getGuestId() {
        return guestId;
    }

    public void setGuestId(Long guestId) {
        this.guestId = guestId;
    }

    public boolean isRanked() {
        return ranked;
    }

    public boolean isHostRankedAgreed() {
        return hostRankedAgreed;
    }

    public boolean isGuestRankedAgreed() {
        return guestRankedAgreed;
    }

    public boolean isHostReady() {
        return hostReady;
    }

    public boolean isGuestReady() {
        return guestReady;
    }

    public RoomMode getMode() {
        return mode;
    }

    public Integer getDurationMinutes() {
        return durationMinutes;
    }

    public PrivateRoomStatus getStatus() {
        return status;
    }

    public void setStatus(PrivateRoomStatus status) {
        this.status = status;
    }

    public Instant getLastActivityAt() {
        return lastActivityAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
