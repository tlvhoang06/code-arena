package com.codearena.modules.match.entity;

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
 * One row of {@code matchmaking_queue}. {@code user_id} is UNIQUE, so a user owns at most one entry;
 * a new join re-uses (upserts) the user's previous non-SEARCHING entry.
 */
@Entity
@Table(name = "matchmaking_queue")
public class MatchmakingQueueEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    /** ELO snapshot taken from {@code users.elo_rating} at join time. */
    @Column(name = "elo_rating", nullable = false)
    private Integer eloRating;

    @Column(name = "current_tolerance", nullable = false)
    private Integer currentTolerance;

    @Column(name = "joined_at", nullable = false)
    private Instant joinedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private QueueStatus status;

    protected MatchmakingQueueEntry() {
        // JPA
    }

    public MatchmakingQueueEntry(Long userId) {
        this.userId = userId;
    }

    /**
     * (Re)starts a search: used both for a brand new entry and for overwriting an old
     * MATCHED/CANCELLED/EXPIRED entry of the same user.
     */
    public void startSearching(int eloSnapshot, int initialTolerance, Instant now, Instant expiresAt) {
        this.eloRating = eloSnapshot;
        this.currentTolerance = initialTolerance;
        this.joinedAt = now;
        this.expiresAt = expiresAt;
        this.status = QueueStatus.SEARCHING;
    }

    public boolean isSearching() {
        return status == QueueStatus.SEARCHING;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getUserId() {
        return userId;
    }

    public Integer getEloRating() {
        return eloRating;
    }

    public Integer getCurrentTolerance() {
        return currentTolerance;
    }

    public void setCurrentTolerance(Integer currentTolerance) {
        this.currentTolerance = currentTolerance;
    }

    public Instant getJoinedAt() {
        return joinedAt;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }

    public QueueStatus getStatus() {
        return status;
    }

    public void setStatus(QueueStatus status) {
        this.status = status;
    }
}
