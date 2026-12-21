package com.codearena.modules.contest.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;

/** A registration in a contest, holding the score the leaderboard sorts by. */
@Entity
@Table(name = "contest_participants")
public class ContestParticipant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "contest_id", nullable = false, updatable = false)
    private Long contestId;

    @Column(name = "user_id", nullable = false, updatable = false)
    private Long userId;

    @Column(name = "total_score", nullable = false)
    private int totalScore;

    @Column(name = "penalty_minutes", nullable = false)
    private int penaltyMinutes;

    @Column(name = "solved_count", nullable = false)
    private int solvedCount;

    @Column(name = "registered_at", nullable = false, updatable = false)
    private Instant registeredAt;

    @Column(name = "last_accepted_at")
    private Instant lastAcceptedAt;

    protected ContestParticipant() {
        // required by JPA
    }

    public static ContestParticipant register(long contestId, long userId, Instant now) {
        ContestParticipant participant = new ContestParticipant();
        participant.contestId = contestId;
        participant.userId = userId;
        participant.registeredAt = now.truncatedTo(ChronoUnit.MICROS);
        return participant;
    }

    /** Sets the score; returns {@code false} if nothing changed, so no leaderboard update is needed. */
    public boolean applyScore(ContestScore score) {
        Instant lastAccepted = score.lastAcceptedAt() == null
                ? null : score.lastAcceptedAt().truncatedTo(ChronoUnit.MICROS);
        boolean changed = totalScore != score.totalScore()
                || penaltyMinutes != score.penaltyMinutes()
                || solvedCount != score.solvedCount()
                || !Objects.equals(lastAcceptedAt, lastAccepted);
        totalScore = score.totalScore();
        penaltyMinutes = score.penaltyMinutes();
        solvedCount = score.solvedCount();
        lastAcceptedAt = lastAccepted;
        return changed;
    }

    /** No accepted problem yet: the leaderboard treats the next change as the first score. */
    public boolean hasNoScore() {
        return solvedCount == 0 && totalScore == 0;
    }

    public Long getId() {
        return id;
    }

    public Long getContestId() {
        return contestId;
    }

    public Long getUserId() {
        return userId;
    }

    public int getTotalScore() {
        return totalScore;
    }

    public int getPenaltyMinutes() {
        return penaltyMinutes;
    }

    public int getSolvedCount() {
        return solvedCount;
    }

    public Instant getRegisteredAt() {
        return registeredAt;
    }

    public Instant getLastAcceptedAt() {
        return lastAcceptedAt;
    }
}
