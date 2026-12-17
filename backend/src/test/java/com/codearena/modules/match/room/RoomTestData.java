package com.codearena.modules.match.room;

import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.RoomMode;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

/**
 * Shared data of the Private Room tests: room 7 {@code A3B7K9} hosted by user 1, guest user 2, outsider user 3.
 */
final class RoomTestData {

    static final Instant NOW = Instant.parse("2026-11-30T05:22:00Z");
    static final long ROOM_ID = 7L;
    static final String CODE = "A3B7K9";
    static final long HOST = 1L;
    static final long GUEST = 2L;
    static final long OUTSIDER = 3L;
    static final String IP = "203.0.113.7";

    private RoomTestData() {
    }

    static Clock clockAt(Instant instant) {
        return Clock.fixed(instant, ZoneOffset.UTC);
    }

    /** WAITING, no guest, unranked, 30 minutes, last activity {@link #NOW}. */
    static PrivateRoom waitingRoom() {
        PrivateRoom room = PrivateRoom.open(CODE, HOST, 30, false, NOW);
        room.setId(ROOM_ID);
        return room;
    }

    /** WAITING with {@link #GUEST} joined, nobody ready. */
    static PrivateRoom roomWithGuest() {
        PrivateRoom room = waitingRoom();
        room.admitGuest(GUEST, NOW);
        return room;
    }

    /** READY: guest joined and both players ready. */
    static PrivateRoom readyRoom() {
        PrivateRoom room = roomWithGuest();
        room.setReady(HOST, true, NOW);
        room.setReady(GUEST, true, NOW);
        return room;
    }

    /** READY TURN_BASED room (Task #27): 60 minutes (6 turns × 10'), guest joined, both ready. */
    static PrivateRoom readyTurnBasedRoom() {
        PrivateRoom room = PrivateRoom.open(CODE, HOST, RoomMode.TURN_BASED, 60, false, NOW);
        room.setId(ROOM_ID);
        room.admitGuest(GUEST, NOW);
        room.setReady(HOST, true, NOW);
        room.setReady(GUEST, true, NOW);
        return room;
    }

    static PrivateRoom roomInStatus(PrivateRoomStatus status) {
        PrivateRoom room = roomWithGuest();
        room.setStatus(status);
        return room;
    }

    /** A clock the test can move forward. */
    static final class MutableClock extends Clock {

        private Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }
}
