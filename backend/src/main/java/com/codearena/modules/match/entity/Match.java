package com.codearena.modules.match.entity;

import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.MatchExceptions;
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
 * One row of {@code matches}. Foreign keys to {@code users}/{@code problems}/{@code private_rooms}
 * are kept as plain ids so the match module never depends on other modules' entities.
 */
@Entity
@Table(name = "matches")
public class Match {

    public static final int DEFAULT_DURATION_SECONDS = 1800;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(name = "mode", nullable = false, length = 20)
    private MatchMode mode;

    @Column(name = "is_ranked", nullable = false)
    private boolean ranked = true;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private MatchStatus status = MatchStatus.MATCHING;

    @Column(name = "player_a_id", nullable = false)
    private Long playerAId;

    @Column(name = "player_b_id", nullable = false)
    private Long playerBId;

    @Column(name = "problem_id")
    private Long problemId;

    @Column(name = "private_room_id")
    private Long privateRoomId;

    @Column(name = "player_a_ready", nullable = false)
    private boolean playerAReady;

    @Column(name = "player_b_ready", nullable = false)
    private boolean playerBReady;

    @Column(name = "player_a_elo_before", nullable = false)
    private Integer playerAEloBefore;

    @Column(name = "player_b_elo_before", nullable = false)
    private Integer playerBEloBefore;

    @Column(name = "player_a_elo_after")
    private Integer playerAEloAfter;

    @Column(name = "player_b_elo_after")
    private Integer playerBEloAfter;

    @Column(name = "winner_id")
    private Long winnerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "outcome", length = 20)
    private MatchOutcome outcome;

    @Column(name = "elo_applied", nullable = false)
    private boolean eloApplied;

    @Column(name = "duration_seconds", nullable = false)
    private Integer durationSeconds = DEFAULT_DURATION_SECONDS;

    @Column(name = "ready_deadline_at")
    private Instant readyDeadlineAt;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Match() {
        // JPA
    }

    /**
     * Ranked 1vs1 match created by the matchmaking queue: goes straight to the 15s Ready Check.
     */
    public static Match soloRankedReadyCheck(
            long playerAId,
            int playerAElo,
            long playerBId,
            int playerBElo,
            Long problemId,
            Instant createdAt,
            Instant readyDeadlineAt
    ) {
        if (playerAId == playerBId) {
            throw new IllegalArgumentException("A player cannot be matched against themselves");
        }
        Match match = new Match();
        match.mode = MatchMode.SOLO_RANKED;
        match.ranked = true;
        match.status = MatchStatus.READY;
        match.playerAId = playerAId;
        match.playerBId = playerBId;
        match.playerAEloBefore = playerAElo;
        match.playerBEloBefore = playerBElo;
        match.problemId = problemId;
        match.durationSeconds = DEFAULT_DURATION_SECONDS;
        match.createdAt = createdAt;
        match.readyDeadlineAt = readyDeadlineAt;
        return match;
    }

    /**
     * Match of a Private Room started by its host (Task #21, api-contract 7.3.8). Both players already
     * confirmed "ready" in the room lobby, so the 15s Ready Check is skipped, but the match still walks the
     * state machine MATCHING → READY → IN_PROGRESS within this call (both ready flags {@code true},
     * {@code started_at = now}, no {@code ready_deadline_at}). {@code is_ranked} comes from the room: only a
     * room where both players agreed to a ranked match changes ELO.
     */
    public static Match privateRoomStarted(
            long privateRoomId,
            long hostId,
            int hostElo,
            long guestId,
            int guestElo,
            boolean ranked,
            int durationSeconds,
            long problemId,
            Instant now
    ) {
        return privateRoomStarted(MatchMode.PRIVATE_ROOM, privateRoomId, hostId, hostElo, guestId, guestElo, ranked,
                durationSeconds, problemId, now);
    }

    /**
     * Same as {@link #privateRoomStarted(long, long, int, long, int, boolean, int, long, Instant)} with an explicit
     * {@code matches.mode}: {@link MatchMode#PRIVATE_ROOM} for a SOLO room, {@link MatchMode#TURN_BASED} for a
     * TURN_BASED room (Task #27). The turns of a TURN_BASED match live in {@code match_turns}; the match row
     * itself walks the same state machine as any other match.
     */
    public static Match privateRoomStarted(
            MatchMode mode,
            long privateRoomId,
            long hostId,
            int hostElo,
            long guestId,
            int guestElo,
            boolean ranked,
            int durationSeconds,
            long problemId,
            Instant now
    ) {
        if (mode != MatchMode.PRIVATE_ROOM && mode != MatchMode.TURN_BASED) {
            throw new IllegalArgumentException("A private room match is PRIVATE_ROOM or TURN_BASED, not " + mode);
        }
        if (hostId == guestId) {
            throw new IllegalArgumentException("A player cannot be matched against themselves");
        }
        if (durationSeconds <= 0) {
            throw new IllegalArgumentException("durationSeconds must be positive");
        }
        Match match = new Match();
        match.mode = mode;
        match.ranked = ranked;
        match.status = MatchStatus.MATCHING;
        match.playerAId = hostId;
        match.playerBId = guestId;
        match.playerAEloBefore = hostElo;
        match.playerBEloBefore = guestElo;
        match.privateRoomId = privateRoomId;
        match.durationSeconds = durationSeconds;
        match.createdAt = now;

        match.transitionTo(MatchStatus.READY);
        match.playerAReady = true;
        match.playerBReady = true;
        match.start(problemId, now);
        return match;
    }

    // ---------------------------------------------------------------------------------------------
    // Lifecycle (Task #19). Every status change goes through transitionTo(), which enforces the
    // MatchStatus state machine; an illegal move is a 409. Callers hold the row lock
    // (MatchRepository#findByIdForUpdate) so two threads can never both pass the check.
    // ---------------------------------------------------------------------------------------------

    /**
     * Marks one player ready during the Ready Check.
     *
     * @return {@code true} when both players are now ready
     */
    public boolean markReady(long userId) {
        requireStatus(MatchStatus.READY, "Match is not in Ready Check");
        if (isReady(userId)) {
            throw new MatchConflictException("Player is already ready");
        }
        if (playerAId == userId) {
            playerAReady = true;
        } else if (playerBId == userId) {
            playerBReady = true;
        } else {
            throw new IllegalArgumentException("User " + userId + " is not a player of match " + id);
        }
        return bothReady();
    }

    public boolean isReady(long userId) {
        if (playerAId == userId) {
            return playerAReady;
        }
        return playerBId == userId && playerBReady;
    }

    public boolean bothReady() {
        return playerAReady && playerBReady;
    }

    /** READY → IN_PROGRESS: the problem is revealed and the server clock of the match starts. */
    public void start(long problemId, Instant now) {
        transitionTo(MatchStatus.IN_PROGRESS);
        this.problemId = problemId;
        this.startedAt = now;
    }

    /** READY/IN_PROGRESS → CANCELLED. A cancelled match never changes ELO. */
    public void cancel(Instant now) {
        transitionTo(MatchStatus.CANCELLED);
        this.outcome = MatchOutcome.CANCELLED;
        this.winnerId = null;
        this.endedAt = now;
    }

    /** IN_PROGRESS → FINISHED with a final result; the winner is derived from the outcome. */
    public void finish(MatchOutcome outcome, Instant now) {
        if (outcome == null || outcome == MatchOutcome.CANCELLED) {
            throw new IllegalArgumentException("A finished match needs a win/draw/forfeit outcome");
        }
        transitionTo(MatchStatus.FINISHED);
        this.outcome = outcome;
        this.winnerId = outcome.winnerId(playerAId, playerBId);
        this.endedAt = now;
    }

    /**
     * Records the ELO result of a ranked FINISHED match (Task #20): both ratings after the update and
     * {@code elo_applied = true}. Callers hold the row lock, inside the transaction that finished the match.
     *
     * @throws com.codearena.common.api.ApiException 400 {@code "Match already completed"} if ELO was already
     *         applied: the match-level idempotency flag (NFR-06), checked before {@code elo_history}'s
     *         {@code UNIQUE (user_id, match_id)}
     * @throws IllegalStateException if the match is not a FINISHED ranked match (programming error)
     */
    public void recordEloSettlement(int playerAEloAfter, int playerBEloAfter) {
        if (eloApplied) {
            throw MatchExceptions.alreadyCompleted();
        }
        if (status != MatchStatus.FINISHED || !ranked) {
            throw new IllegalStateException("ELO is only applied to a FINISHED ranked match (match " + id
                    + " is " + status + ", ranked=" + ranked + ")");
        }
        this.playerAEloAfter = playerAEloAfter;
        this.playerBEloAfter = playerBEloAfter;
        this.eloApplied = true;
    }

    /** Server-side end of the match ({@code started_at + duration_seconds}); {@code null} before start. */
    public Instant serverEndTime() {
        return startedAt == null ? null : startedAt.plusSeconds(durationSeconds);
    }

    public boolean isCompleted() {
        return status != null && status.isTerminal();
    }

    /** Players take turns ({@code match_turns}, Task #27) instead of racing on the same clock. */
    public boolean isTurnBased() {
        return mode == MatchMode.TURN_BASED;
    }

    private void transitionTo(MatchStatus target) {
        if (status == null || !status.canTransitionTo(target)) {
            throw new MatchConflictException("Invalid match status transition: " + status + " -> " + target);
        }
        this.status = target;
    }

    private void requireStatus(MatchStatus expected, String message) {
        if (status != expected) {
            throw new MatchConflictException(message);
        }
    }

    public boolean involves(long userId) {
        return playerAId == userId || playerBId == userId;
    }

    public long opponentOf(long userId) {
        if (playerAId == userId) {
            return playerBId;
        }
        if (playerBId == userId) {
            return playerAId;
        }
        throw new IllegalArgumentException("User " + userId + " is not a player of match " + id);
    }

    public int eloBeforeOf(long userId) {
        return playerAId == userId ? playerAEloBefore : playerBEloBefore;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public MatchMode getMode() {
        return mode;
    }

    public boolean isRanked() {
        return ranked;
    }

    public MatchStatus getStatus() {
        return status;
    }

    public void setStatus(MatchStatus status) {
        this.status = status;
    }

    public Long getPlayerAId() {
        return playerAId;
    }

    public Long getPlayerBId() {
        return playerBId;
    }

    public Long getProblemId() {
        return problemId;
    }

    public void setProblemId(Long problemId) {
        this.problemId = problemId;
    }

    public Long getPrivateRoomId() {
        return privateRoomId;
    }

    public boolean isPlayerAReady() {
        return playerAReady;
    }

    public void setPlayerAReady(boolean playerAReady) {
        this.playerAReady = playerAReady;
    }

    public boolean isPlayerBReady() {
        return playerBReady;
    }

    public void setPlayerBReady(boolean playerBReady) {
        this.playerBReady = playerBReady;
    }

    public Integer getPlayerAEloBefore() {
        return playerAEloBefore;
    }

    public Integer getPlayerBEloBefore() {
        return playerBEloBefore;
    }

    public Integer getPlayerAEloAfter() {
        return playerAEloAfter;
    }

    public void setPlayerAEloAfter(Integer playerAEloAfter) {
        this.playerAEloAfter = playerAEloAfter;
    }

    public Integer getPlayerBEloAfter() {
        return playerBEloAfter;
    }

    public void setPlayerBEloAfter(Integer playerBEloAfter) {
        this.playerBEloAfter = playerBEloAfter;
    }

    public Long getWinnerId() {
        return winnerId;
    }

    public void setWinnerId(Long winnerId) {
        this.winnerId = winnerId;
    }

    public MatchOutcome getOutcome() {
        return outcome;
    }

    public void setOutcome(MatchOutcome outcome) {
        this.outcome = outcome;
    }

    public boolean isEloApplied() {
        return eloApplied;
    }

    public void setEloApplied(boolean eloApplied) {
        this.eloApplied = eloApplied;
    }

    public Integer getDurationSeconds() {
        return durationSeconds;
    }

    public Instant getReadyDeadlineAt() {
        return readyDeadlineAt;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public void setStartedAt(Instant startedAt) {
        this.startedAt = startedAt;
    }

    public Instant getEndedAt() {
        return endedAt;
    }

    public void setEndedAt(Instant endedAt) {
        this.endedAt = endedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
