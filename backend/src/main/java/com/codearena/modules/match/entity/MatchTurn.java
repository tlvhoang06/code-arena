package com.codearena.modules.match.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Duration;
import java.time.Instant;

/**
 * One row of {@code match_turns}: a turn of a TURN_BASED match (FR-11, api-contract 7.4). A turn is created
 * ACTIVE with its server deadline stored in the DB ({@code deadline_at}), so a restarted backend knows exactly
 * whose turn it is and until when. It is closed exactly once, as SUBMITTED or SKIPPED, by the turn engine while
 * it holds the row lock of the match.
 *
 * <p>{@code match_id}/{@code player_id} are plain ids, like in {@link Match}.
 */
@Entity
@Table(name = "match_turns")
public class MatchTurn {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "match_id", nullable = false, updatable = false)
    private Long matchId;

    @Column(name = "turn_number", nullable = false, updatable = false)
    private Integer turnNumber;

    @Column(name = "player_id", nullable = false, updatable = false)
    private Long playerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private MatchTurnStatus status = MatchTurnStatus.ACTIVE;

    @Column(name = "started_at", nullable = false, updatable = false)
    private Instant startedAt;

    @Column(name = "deadline_at", nullable = false, updatable = false)
    private Instant deadlineAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    protected MatchTurn() {
        // JPA
    }

    /** A new ACTIVE turn of {@code playerId}, ending at {@code startedAt + length}. */
    public static MatchTurn open(long matchId, int turnNumber, long playerId, Instant startedAt, Duration length) {
        if (turnNumber < 1) {
            throw new IllegalArgumentException("turnNumber starts at 1");
        }
        if (length.isNegative() || length.isZero()) {
            throw new IllegalArgumentException("A turn needs a positive length");
        }
        MatchTurn turn = new MatchTurn();
        turn.matchId = matchId;
        turn.turnNumber = turnNumber;
        turn.playerId = playerId;
        turn.startedAt = startedAt;
        turn.deadlineAt = startedAt.plus(length);
        return turn;
    }

    /**
     * ACTIVE → SUBMITTED/SKIPPED at {@code at}.
     *
     * @throws IllegalStateException if the turn is already closed (the caller holds the match lock, so this is a
     *                               programming error, not a race)
     */
    public void close(MatchTurnStatus result, Instant at) {
        if (result == null || !result.isClosed()) {
            throw new IllegalArgumentException("A turn closes as SUBMITTED or SKIPPED, not " + result);
        }
        if (status.isClosed()) {
            throw new IllegalStateException("Turn " + turnNumber + " of match " + matchId + " is already " + status);
        }
        this.status = result;
        this.completedAt = at;
    }

    public boolean isActive() {
        return status == MatchTurnStatus.ACTIVE;
    }

    public boolean isSkipped() {
        return status == MatchTurnStatus.SKIPPED;
    }

    /**
     * Whether a submission made at {@code submittedAt} belongs to this turn: from its start (inclusive) to its
     * deadline, or to its earlier close (exclusive).
     */
    public boolean covers(Instant submittedAt) {
        Instant end = completedAt != null && completedAt.isBefore(deadlineAt) ? completedAt : deadlineAt;
        return !submittedAt.isBefore(startedAt) && submittedAt.isBefore(end);
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getMatchId() {
        return matchId;
    }

    public Integer getTurnNumber() {
        return turnNumber;
    }

    public Long getPlayerId() {
        return playerId;
    }

    public MatchTurnStatus getStatus() {
        return status;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public Instant getDeadlineAt() {
        return deadlineAt;
    }

    public Instant getCompletedAt() {
        return completedAt;
    }
}
