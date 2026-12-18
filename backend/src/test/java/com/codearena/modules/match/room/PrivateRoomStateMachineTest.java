package com.codearena.modules.match.room;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.RoomMode;
import com.codearena.modules.match.exception.MatchConflictException;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;

import java.time.Instant;

import static com.codearena.modules.match.room.RoomTestData.CODE;
import static com.codearena.modules.match.room.RoomTestData.GUEST;
import static com.codearena.modules.match.room.RoomTestData.HOST;
import static com.codearena.modules.match.room.RoomTestData.NOW;
import static com.codearena.modules.match.room.RoomTestData.OUTSIDER;
import static com.codearena.modules.match.room.RoomTestData.ROOM_ID;
import static com.codearena.modules.match.room.RoomTestData.readyRoom;
import static com.codearena.modules.match.room.RoomTestData.roomInStatus;
import static com.codearena.modules.match.room.RoomTestData.roomWithGuest;
import static com.codearena.modules.match.room.RoomTestData.waitingRoom;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Lobby state machine of {@link PrivateRoom} (api-contract 7.3, "Máy trạng thái của phòng") and the
 * {@link Match#privateRoomStarted} factory that turns a READY room into a running match.
 */
class PrivateRoomStateMachineTest {

    private static final Instant LATER = NOW.plusSeconds(60);

    private static void assertStatus(ApiException ex, HttpStatus status, String message) {
        assertThat(ex.getStatus()).isEqualTo(status);
        assertThat(ex.getMessage()).isEqualTo(message);
    }

    @Nested
    class Open {

        @Test
        void newRoomIsWaitingUnrankedWithItsSettings() {
            PrivateRoom room = PrivateRoom.open(CODE, HOST, 45, false, NOW);

            assertThat(room.getRoomCode()).isEqualTo(CODE);
            assertThat(room.getHostId()).isEqualTo(HOST);
            assertThat(room.getGuestId()).isNull();
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.getDurationMinutes()).isEqualTo(45);
            assertThat(room.durationSeconds()).isEqualTo(2700);
            assertThat(room.isRanked()).isFalse();
            assertThat(room.isHostRankedAgreed()).isFalse();
            assertThat(room.isHostReady()).isFalse();
            assertThat(room.getLastActivityAt()).isEqualTo(NOW);
            assertThat(room.getCreatedAt()).isEqualTo(NOW);
            assertThat(room.getMode()).isEqualTo(RoomMode.SOLO);
        }

        @Test
        void turnBasedRoomKeepsItsMode() {
            PrivateRoom room = PrivateRoom.open(CODE, HOST, RoomMode.TURN_BASED, 60, false, NOW);

            assertThat(room.getMode()).isEqualTo(RoomMode.TURN_BASED);
            assertThat(room.getDurationMinutes()).isEqualTo(60);
            assertThat(new PrivateRoom(CODE, HOST, NOW).getMode()).isEqualTo(RoomMode.SOLO);
        }

        @Test
        void aRoomNeedsAMode() {
            assertThatThrownBy(() -> PrivateRoom.open(CODE, HOST, null, 30, false, NOW))
                    .isInstanceOf(IllegalArgumentException.class);
        }

        @Test
        void askingForARankedRoomOnlyRecordsTheHostConsent() {
            PrivateRoom room = PrivateRoom.open(CODE, HOST, 30, true, NOW);

            assertThat(room.isHostRankedAgreed()).isTrue();
            assertThat(room.isGuestRankedAgreed()).isFalse();
            assertThat(room.isRanked()).isFalse();
        }

        @ParameterizedTest
        @ValueSource(ints = {4, 121, 0, -5})
        void durationOutsideFiveToOneHundredTwentyIsBadRequest(int minutes) {
            assertThatThrownBy(() -> PrivateRoom.open(CODE, HOST, minutes, false, NOW))
                    .isInstanceOfSatisfying(ApiException.class,
                            ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
        }

        @ParameterizedTest
        @ValueSource(ints = {5, 120})
        void durationBoundsAreAccepted(int minutes) {
            assertThat(PrivateRoom.open(CODE, HOST, minutes, false, NOW).getDurationMinutes()).isEqualTo(minutes);
        }
    }

    @Nested
    class Join {

        @Test
        void guestJoinsWaitingRoomWithNobodyReady() {
            PrivateRoom room = waitingRoom();

            room.admitGuest(GUEST, LATER);

            assertThat(room.getGuestId()).isEqualTo(GUEST);
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.isHostReady()).isFalse();
            assertThat(room.isGuestReady()).isFalse();
            assertThat(room.isMember(GUEST)).isTrue();
            assertThat(room.getLastActivityAt()).isEqualTo(LATER);
        }

        @Test
        void hostJoiningOwnRoomIsBadRequest() {
            assertThatThrownBy(() -> waitingRoom().admitGuest(HOST, NOW))
                    .isInstanceOfSatisfying(ApiException.class,
                            ex -> assertStatus(ex, HttpStatus.BAD_REQUEST, PrivateRoom.HOST_SELF_JOIN));
        }

        @Test
        void fullRoomIsConflict() {
            assertThatThrownBy(() -> roomWithGuest().admitGuest(OUTSIDER, NOW))
                    .isInstanceOfSatisfying(MatchConflictException.class,
                            ex -> assertThat(ex.getMessage()).isEqualTo(PrivateRoom.ROOM_FULL));
        }

        @ParameterizedTest
        @EnumSource(value = PrivateRoomStatus.class, names = {"READY", "IN_PROGRESS", "FINISHED", "CLOSED"})
        void onlyAWaitingRoomCanBeJoined(PrivateRoomStatus status) {
            PrivateRoom room = waitingRoom();
            room.setStatus(status);

            assertThatThrownBy(() -> room.admitGuest(GUEST, NOW))
                    .isInstanceOfSatisfying(MatchConflictException.class,
                            ex -> assertThat(ex.getMessage()).isEqualTo(PrivateRoom.NOT_OPEN));
        }

        @Test
        void requireAdmissibleChangesNothing() {
            PrivateRoom room = waitingRoom();

            room.requireAdmissible(GUEST);

            assertThat(room.getGuestId()).isNull();
        }
    }

    @Nested
    class Ready {

        @Test
        void roomIsReadyOnlyWhenBothPlayersAreReady() {
            PrivateRoom room = roomWithGuest();

            room.setReady(HOST, true, NOW);
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.isHostReady()).isTrue();

            room.setReady(GUEST, true, LATER);
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.READY);
            assertThat(room.getLastActivityAt()).isEqualTo(LATER);
        }

        @Test
        void aReadyGuestAloneLeavesTheRoomWaiting() {
            PrivateRoom room = roomWithGuest();

            room.setReady(GUEST, true, NOW);

            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.isGuestReady()).isTrue();
            assertThat(room.isHostReady()).isFalse();
        }

        @Test
        void unReadyMovesAReadyRoomBackToWaiting() {
            PrivateRoom room = readyRoom();

            room.setReady(GUEST, false, LATER);

            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.isHostReady()).isTrue();
            assertThat(room.isGuestReady()).isFalse();
        }

        @Test
        void readyWithoutGuestIsConflict() {
            assertThatThrownBy(() -> waitingRoom().setReady(HOST, true, NOW))
                    .isInstanceOfSatisfying(MatchConflictException.class,
                            ex -> assertThat(ex.getMessage()).isEqualTo(PrivateRoom.NO_GUEST));
        }

        @ParameterizedTest
        @EnumSource(value = PrivateRoomStatus.class, names = {"IN_PROGRESS", "FINISHED", "CLOSED"})
        void readyOutsideTheLobbyIsConflict(PrivateRoomStatus status) {
            PrivateRoom room = roomInStatus(status);

            assertThatThrownBy(() -> room.setReady(HOST, true, NOW))
                    .isInstanceOfSatisfying(MatchConflictException.class,
                            ex -> assertThat(ex.getMessage()).isEqualTo(PrivateRoom.NOT_OPEN));
        }

        @Test
        void outsiderIsRejected() {
            assertThatThrownBy(() -> roomWithGuest().setReady(OUTSIDER, true, NOW))
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Nested
    class RankedConsent {

        @Test
        void rankedOnlyWhenBothAgreeAndTheChangeResetsReadiness() {
            PrivateRoom room = readyRoom();

            assertThat(room.setRankedConsent(HOST, true, NOW)).isFalse();
            assertThat(room.isRanked()).isFalse();
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.READY);

            assertThat(room.setRankedConsent(GUEST, true, LATER)).isTrue();
            assertThat(room.isRanked()).isTrue();
            assertThat(room.isHostReady()).isFalse();
            assertThat(room.isGuestReady()).isFalse();
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.getLastActivityAt()).isEqualTo(LATER);
        }

        @Test
        void withdrawingConsentMakesTheRoomUnrankedAndResetsReadiness() {
            PrivateRoom room = roomWithGuest();
            room.setRankedConsent(HOST, true, NOW);
            room.setRankedConsent(GUEST, true, NOW);
            room.setReady(HOST, true, NOW);
            room.setReady(GUEST, true, NOW);

            assertThat(room.setRankedConsent(HOST, false, LATER)).isTrue();

            assertThat(room.isRanked()).isFalse();
            assertThat(room.isGuestRankedAgreed()).isTrue();
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.isHostReady()).isFalse();
        }

        @Test
        void hostCanConsentBeforeAGuestJoins() {
            PrivateRoom room = waitingRoom();

            room.setRankedConsent(HOST, true, NOW);

            assertThat(room.isHostRankedAgreed()).isTrue();
            assertThat(room.isRanked()).isFalse();
        }

        @ParameterizedTest
        @EnumSource(value = PrivateRoomStatus.class, names = {"IN_PROGRESS", "FINISHED", "CLOSED"})
        void consentOutsideTheLobbyIsConflict(PrivateRoomStatus status) {
            PrivateRoom room = roomInStatus(status);

            assertThatThrownBy(() -> room.setRankedConsent(GUEST, true, NOW))
                    .isInstanceOf(MatchConflictException.class);
        }
    }

    @Nested
    class RemoveGuest {

        @Test
        void removingTheGuestResetsTheLobbyButKeepsTheHostConsent() {
            PrivateRoom room = roomWithGuest();
            room.setRankedConsent(HOST, true, NOW);
            room.setRankedConsent(GUEST, true, NOW);
            room.setReady(HOST, true, NOW);
            room.setReady(GUEST, true, NOW);

            assertThat(room.removeGuest(LATER)).isEqualTo(GUEST);

            assertThat(room.getGuestId()).isNull();
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.isRanked()).isFalse();
            assertThat(room.isHostRankedAgreed()).isTrue();
            assertThat(room.isGuestRankedAgreed()).isFalse();
            assertThat(room.isHostReady()).isFalse();
            assertThat(room.isGuestReady()).isFalse();
            assertThat(room.getLastActivityAt()).isEqualTo(LATER);
        }

        @Test
        void noGuestIsBadRequest() {
            assertThatThrownBy(() -> waitingRoom().removeGuest(NOW))
                    .isInstanceOfSatisfying(ApiException.class,
                            ex -> assertStatus(ex, HttpStatus.BAD_REQUEST, PrivateRoom.NOTHING_TO_KICK));
        }

        @Test
        void startedRoomIsConflict() {
            assertThatThrownBy(() -> roomInStatus(PrivateRoomStatus.IN_PROGRESS).removeGuest(NOW))
                    .isInstanceOf(MatchConflictException.class);
        }
    }

    @Nested
    class CloseStartFinish {

        @ParameterizedTest
        @EnumSource(value = PrivateRoomStatus.class, names = {"WAITING", "READY"})
        void openRoomCanBeClosed(PrivateRoomStatus status) {
            PrivateRoom room = roomInStatus(status);

            room.close(LATER);

            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.CLOSED);
            assertThat(room.getLastActivityAt()).isEqualTo(LATER);
        }

        @ParameterizedTest
        @EnumSource(value = PrivateRoomStatus.class, names = {"IN_PROGRESS", "FINISHED", "CLOSED"})
        void onlyAnOpenRoomCanBeClosed(PrivateRoomStatus status) {
            assertThatThrownBy(() -> roomInStatus(status).close(NOW)).isInstanceOf(MatchConflictException.class);
        }

        @Test
        void readyRoomStarts() {
            PrivateRoom room = readyRoom();

            room.startMatch(LATER);

            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.IN_PROGRESS);
            assertThat(room.isOpen()).isFalse();
        }

        @ParameterizedTest
        @EnumSource(value = PrivateRoomStatus.class, names = {"WAITING", "IN_PROGRESS", "FINISHED", "CLOSED"})
        void onlyAReadyRoomStarts(PrivateRoomStatus status) {
            assertThatThrownBy(() -> roomInStatus(status).startMatch(NOW))
                    .isInstanceOfSatisfying(MatchConflictException.class,
                            ex -> assertThat(ex.getMessage()).isEqualTo(PrivateRoom.NOT_READY));
        }

        @Test
        void finishMatchOnlyMovesAnInProgressRoom() {
            PrivateRoom running = roomInStatus(PrivateRoomStatus.IN_PROGRESS);
            assertThat(running.finishMatch(LATER)).isTrue();
            assertThat(running.getStatus()).isEqualTo(PrivateRoomStatus.FINISHED);

            PrivateRoom closed = roomInStatus(PrivateRoomStatus.CLOSED);
            assertThat(closed.finishMatch(LATER)).isFalse();
            assertThat(closed.getStatus()).isEqualTo(PrivateRoomStatus.CLOSED);
        }

        @Test
        void idleMeansOpenAndNoActivitySinceTheCutoffInclusive() {
            PrivateRoom room = waitingRoom();

            assertThat(room.isIdleSince(NOW)).isTrue();
            assertThat(room.isIdleSince(NOW.minusMillis(1))).isFalse();

            room.setStatus(PrivateRoomStatus.IN_PROGRESS);
            assertThat(room.isIdleSince(NOW.plusSeconds(3600))).isFalse();
        }
    }

    @Nested
    class MatchFromRoom {

        @Test
        void startedRoomMatchIsInProgressWithBothPlayersReadyAndNoReadyCheck() {
            Match match = Match.privateRoomStarted(ROOM_ID, HOST, 1200, GUEST, 1240, true, 2700, 5L, NOW);

            assertThat(match.getMode()).isEqualTo(MatchMode.PRIVATE_ROOM);
            assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
            assertThat(match.isRanked()).isTrue();
            assertThat(match.getPrivateRoomId()).isEqualTo(ROOM_ID);
            assertThat(match.getPlayerAId()).isEqualTo(HOST);
            assertThat(match.getPlayerBId()).isEqualTo(GUEST);
            assertThat(match.getPlayerAEloBefore()).isEqualTo(1200);
            assertThat(match.getPlayerBEloBefore()).isEqualTo(1240);
            assertThat(match.bothReady()).isTrue();
            assertThat(match.getProblemId()).isEqualTo(5L);
            assertThat(match.getReadyDeadlineAt()).isNull();
            assertThat(match.getStartedAt()).isEqualTo(NOW);
            assertThat(match.getCreatedAt()).isEqualTo(NOW);
            assertThat(match.getDurationSeconds()).isEqualTo(2700);
            assertThat(match.serverEndTime()).isEqualTo(NOW.plusSeconds(2700));
            assertThat(match.isEloApplied()).isFalse();
        }

        @Test
        void unrankedRoomGivesAnUnrankedMatch() {
            assertThat(Match.privateRoomStarted(ROOM_ID, HOST, 1200, GUEST, 1240, false, 1800, 5L, NOW).isRanked())
                    .isFalse();
        }

        @Test
        void invalidArgumentsAreProgrammingErrors() {
            assertThatThrownBy(() -> Match.privateRoomStarted(ROOM_ID, HOST, 1200, HOST, 1200, false, 1800, 5L, NOW))
                    .isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> Match.privateRoomStarted(ROOM_ID, HOST, 1200, GUEST, 1240, false, 0, 5L, NOW))
                    .isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> Match.privateRoomStarted(MatchMode.SOLO_RANKED, ROOM_ID, HOST, 1200, GUEST, 1240,
                    false, 1800, 5L, NOW)).isInstanceOf(IllegalArgumentException.class);
        }

        @Test
        void turnBasedRoomGivesATurnBasedMatchOnTheSameStateMachine() {
            Match match = Match.privateRoomStarted(MatchMode.TURN_BASED, ROOM_ID, HOST, 1200, GUEST, 1240, true, 3600,
                    5L, NOW);

            assertThat(match.getMode()).isEqualTo(MatchMode.TURN_BASED);
            assertThat(match.isTurnBased()).isTrue();
            assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
            assertThat(match.isRanked()).isTrue();
            assertThat(match.getDurationSeconds()).isEqualTo(3600);
            assertThat(Match.privateRoomStarted(ROOM_ID, HOST, 1200, GUEST, 1240, true, 3600, 5L, NOW).isTurnBased())
                    .isFalse();
        }
    }
}
