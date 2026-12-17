package com.codearena.modules.match.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;

/**
 * One row of {@code private_room_kicked_users} (U002 A5): a user the host kicked out of a room. The user can
 * never join that room again ({@code POST /api/rooms/join} → 403). Composite primary key
 * {@code (room_id, user_id)}; the row is deleted with its room ({@code ON DELETE CASCADE}).
 */
@Entity
@Table(name = "private_room_kicked_users")
@IdClass(PrivateRoomKick.Key.class)
public class PrivateRoomKick {

    @Id
    @Column(name = "room_id", nullable = false)
    private Long roomId;

    @Id
    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "kicked_at", nullable = false)
    private Instant kickedAt;

    protected PrivateRoomKick() {
        // JPA
    }

    public PrivateRoomKick(long roomId, long userId, Instant kickedAt) {
        this.roomId = roomId;
        this.userId = userId;
        this.kickedAt = kickedAt;
    }

    public Long getRoomId() {
        return roomId;
    }

    public Long getUserId() {
        return userId;
    }

    public Instant getKickedAt() {
        return kickedAt;
    }

    /** Composite id {@code (room_id, user_id)}. */
    public static class Key implements Serializable {

        private Long roomId;
        private Long userId;

        protected Key() {
            // JPA
        }

        public Key(Long roomId, Long userId) {
            this.roomId = roomId;
            this.userId = userId;
        }

        @Override
        public boolean equals(Object other) {
            if (this == other) {
                return true;
            }
            if (!(other instanceof Key key)) {
                return false;
            }
            return Objects.equals(roomId, key.roomId) && Objects.equals(userId, key.userId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(roomId, userId);
        }
    }
}
