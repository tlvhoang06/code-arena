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
 * One row of {@code private_rooms}. Task #17 only reads it (queue join conflict check and
 * {@code GET /api/matches/active}); room behaviour belongs to Task #21.
 */
@Entity
@Table(name = "private_rooms")
public class PrivateRoom {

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

    @Column(name = "duration_minutes", nullable = false)
    private Integer durationMinutes = 30;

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

    public PrivateRoom(String roomCode, Long hostId, Instant now) {
        this.roomCode = roomCode;
        this.hostId = hostId;
        this.lastActivityAt = now;
        this.createdAt = now;
    }

    public boolean isHost(long userId) {
        return hostId != null && hostId == userId;
    }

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
