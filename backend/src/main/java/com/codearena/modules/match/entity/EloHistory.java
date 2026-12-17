package com.codearena.modules.match.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * One row of {@code elo_history}: the ELO change of one player in one ranked match (Task #20, NFR-06).
 * Written once, never updated. {@code UNIQUE (user_id, match_id)} is the database's last line of defence
 * against applying the ELO of a match twice.
 *
 * <p>{@code user_id}/{@code match_id} are plain ids, as in {@link Match}, so the match module never depends on
 * the user module's entity.
 */
@Entity
@Table(name = "elo_history")
public class EloHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private Long userId;

    @Column(name = "match_id", nullable = false, updatable = false)
    private Long matchId;

    @Column(name = "elo_before", nullable = false, updatable = false)
    private Integer eloBefore;

    @Column(name = "elo_after", nullable = false, updatable = false)
    private Integer eloAfter;

    @Column(name = "elo_delta", nullable = false, updatable = false)
    private Integer eloDelta;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected EloHistory() {
        // JPA
    }

    /**
     * @param createdAt the moment the match ended, so the history and {@code matches.ended_at} agree
     *                  (api-contract 7.2.5/7.2.6 examples)
     */
    public static EloHistory of(long userId, long matchId, int eloBefore, int eloAfter, Instant createdAt) {
        EloHistory row = new EloHistory();
        row.userId = userId;
        row.matchId = matchId;
        row.eloBefore = eloBefore;
        row.eloAfter = eloAfter;
        // Always after − before, so the audit log adds up even when the rating was clamped at 0.
        row.eloDelta = eloAfter - eloBefore;
        row.createdAt = createdAt;
        return row;
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public Long getMatchId() {
        return matchId;
    }

    public Integer getEloBefore() {
        return eloBefore;
    }

    public Integer getEloAfter() {
        return eloAfter;
    }

    public Integer getEloDelta() {
        return eloDelta;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
