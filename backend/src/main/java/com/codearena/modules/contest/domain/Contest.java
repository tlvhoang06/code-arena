package com.codearena.modules.contest.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** A contest ({@code contests}); its problems and participants live in their own tables. */
@Entity
@Table(name = "contests")
public class Contest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120, unique = true)
    private String slug;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    @Column(name = "organizer_id", nullable = false, updatable = false)
    private Long organizerId;

    @Column(name = "start_time", nullable = false)
    private Instant startTime;

    @Column(name = "end_time", nullable = false)
    private Instant endTime;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ContestStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Contest() {
        // required by JPA
    }

    public static Contest create(long organizerId, String slug, String title, String description,
                                 Instant startTime, Instant endTime, Instant now) {
        Contest contest = new Contest();
        contest.organizerId = organizerId;
        contest.status = ContestStatus.UPCOMING;
        contest.createdAt = truncate(now);
        contest.update(slug, title, description, startTime, endTime, now);
        return contest;
    }

    public void update(String slug, String title, String description,
                       Instant startTime, Instant endTime, Instant now) {
        this.slug = slug;
        this.title = title;
        this.description = description;
        this.startTime = truncate(startTime);
        this.endTime = truncate(endTime);
        this.updatedAt = truncate(now);
    }

    /** The status the clock says the contest is in, whatever the column holds right now. */
    public ContestStatus statusAt(Instant now) {
        return ContestStatus.at(now, startTime, endTime);
    }

    /** Postgres keeps microseconds; truncating here keeps what is returned equal to what is stored. */
    private static Instant truncate(Instant instant) {
        return instant.truncatedTo(ChronoUnit.MICROS);
    }

    public Long getId() {
        return id;
    }

    public String getSlug() {
        return slug;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public Long getOrganizerId() {
        return organizerId;
    }

    public Instant getStartTime() {
        return startTime;
    }

    public Instant getEndTime() {
        return endTime;
    }

    public ContestStatus getStatus() {
        return status;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
