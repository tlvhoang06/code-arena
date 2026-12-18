package com.codearena.modules.match.room;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.engine.dto.MatchTopicPayloads;
import com.codearena.modules.match.engine.event.MatchTopicMessage;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomKick;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.RoomMode;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.RoomCodeGuessLimitException;
import com.codearena.modules.match.exception.UnauthenticatedPlayerException;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.queue.port.ProblemSelectorPort;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import com.codearena.modules.match.repository.PrivateRoomKickRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import com.codearena.modules.match.room.dto.CreateRoomRequest;
import com.codearena.modules.match.room.dto.RankedConsentResponse;
import com.codearena.modules.match.room.dto.RoomKickResponse;
import com.codearena.modules.match.room.dto.RoomLeaveResponse;
import com.codearena.modules.match.room.dto.RoomReadyResponse;
import com.codearena.modules.match.room.dto.RoomResponse;
import com.codearena.modules.match.room.dto.RoomStartResponse;
import com.codearena.modules.match.room.dto.RoomTopicPayloads;
import com.codearena.modules.match.room.event.RoomTopicMessage;
import com.codearena.modules.match.turnbased.TurnBasedEngine;
import com.codearena.modules.match.turnbased.TurnBasedRules;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static com.codearena.modules.match.room.RoomTestData.CODE;
import static com.codearena.modules.match.room.RoomTestData.GUEST;
import static com.codearena.modules.match.room.RoomTestData.HOST;
import static com.codearena.modules.match.room.RoomTestData.IP;
import static com.codearena.modules.match.room.RoomTestData.NOW;
import static com.codearena.modules.match.room.RoomTestData.OUTSIDER;
import static com.codearena.modules.match.room.RoomTestData.ROOM_ID;
import static com.codearena.modules.match.room.RoomTestData.clockAt;
import static com.codearena.modules.match.room.RoomTestData.readyRoom;
import static com.codearena.modules.match.room.RoomTestData.readyTurnBasedRoom;
import static com.codearena.modules.match.room.RoomTestData.roomInStatus;
import static com.codearena.modules.match.room.RoomTestData.roomWithGuest;
import static com.codearena.modules.match.room.RoomTestData.waitingRoom;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * Use cases of {@link PrivateRoomService} (api-contract 7.3, TC-07) with mocked repositories: the status code of
 * every guard, the order of the guards, the locks taken and the STOMP messages published.
 */
@ExtendWith(MockitoExtension.class)
class PrivateRoomServiceTest {

    private static final Instant LATER = NOW.plusSeconds(90);
    private static final PlayerSnapshot HOST_PLAYER = new PlayerSnapshot(HOST, "Coder A", 1200);
    private static final PlayerSnapshot GUEST_PLAYER = new PlayerSnapshot(GUEST, "Coder B", 1240);

    @Mock
    private PrivateRoomRepository roomRepository;
    @Mock
    private PrivateRoomKickRepository kickRepository;
    @Mock
    private MatchRepository matchRepository;
    @Mock
    private MatchmakingQueueRepository queueRepository;
    @Mock
    private PlayerDirectory playerDirectory;
    @Mock
    private ProblemSelectorPort problemSelector;
    @Mock
    private RoomCodeGenerator codeGenerator;
    @Mock
    private RoomCodeGuessLimiter guessLimiter;
    @Mock
    private TurnBasedEngine turnEngine;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    private PrivateRoomService service;

    @BeforeEach
    void setUp() {
        service = new PrivateRoomService(roomRepository, kickRepository, matchRepository, queueRepository,
                playerDirectory, problemSelector, codeGenerator, guessLimiter, turnEngine, eventPublisher,
                clockAt(LATER));
    }

    private void roomLocked(PrivateRoom room) {
        when(roomRepository.findByRoomCodeForUpdate(CODE)).thenReturn(Optional.of(room));
    }

    private void notBusy(long userId) {
        when(matchRepository.findActiveMatchOf(userId)).thenReturn(Optional.empty());
        when(roomRepository.findActiveRoomOf(userId)).thenReturn(Optional.empty());
        when(queueRepository.findByUserId(userId)).thenReturn(Optional.empty());
    }

    private RoomTopicMessage publishedRoomMessage() {
        ArgumentCaptor<RoomTopicMessage> captor = ArgumentCaptor.forClass(RoomTopicMessage.class);
        verify(eventPublisher).publishEvent(captor.capture());
        return captor.getValue();
    }

    private static void assertApiError(Throwable thrown, HttpStatus status, String message) {
        assertThat(thrown).isInstanceOf(ApiException.class);
        ApiException ex = (ApiException) thrown;
        assertThat(ex.getStatus()).isEqualTo(status);
        assertThat(ex.getMessage()).isEqualTo(message);
    }

    private static MatchmakingQueueEntry searchingEntry(long userId, Instant joinedAt) {
        MatchmakingQueueEntry entry = new MatchmakingQueueEntry(userId);
        entry.startSearching(1200, 100, joinedAt, joinedAt.plusSeconds(180));
        return entry;
    }

    @Nested
    class Create {

        @Test
        void createsAWaitingRoomWithAFreshCodeAndTheRequestedSettings() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            notBusy(HOST);
            when(codeGenerator.next()).thenReturn("TAKEN1", CODE);
            when(roomRepository.existsByRoomCode("TAKEN1")).thenReturn(true);
            when(roomRepository.existsByRoomCode(CODE)).thenReturn(false);
            when(roomRepository.saveAndFlush(any(PrivateRoom.class))).thenAnswer(invocation -> {
                PrivateRoom saved = invocation.getArgument(0);
                saved.setId(ROOM_ID);
                return saved;
            });

            RoomResponse room = service.create(HOST, new CreateRoomRequest(45, true, RoomMode.SOLO));

            assertThat(room.id()).isEqualTo(ROOM_ID);
            assertThat(room.roomCode()).isEqualTo(CODE);
            assertThat(room.hostId()).isEqualTo(HOST);
            assertThat(room.guestId()).isNull();
            assertThat(room.mode()).isEqualTo(RoomMode.SOLO);
            assertThat(room.isRanked()).isFalse();
            assertThat(room.hostRankedAgreed()).isTrue();
            assertThat(room.durationMinutes()).isEqualTo(45);
            assertThat(room.status()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.lastActivityAt()).isEqualTo(LATER);
            assertThat(room.createdAt()).isEqualTo(LATER);
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void defaultsAreThirtyMinutesUnrankedSolo() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            notBusy(HOST);
            when(codeGenerator.next()).thenReturn(CODE);
            when(roomRepository.saveAndFlush(any(PrivateRoom.class))).thenAnswer(invocation -> invocation.getArgument(0));

            RoomResponse room = service.create(HOST, CreateRoomRequest.defaults());

            assertThat(room.durationMinutes()).isEqualTo(30);
            assertThat(room.hostRankedAgreed()).isFalse();
            assertThat(room.mode()).isEqualTo(RoomMode.SOLO);
        }

        @Test
        void locksTheUserRowBeforeTheBusyCheck() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            when(matchRepository.findActiveMatchOf(HOST)).thenReturn(Optional.of(activeMatch()));

            assertThatThrownBy(() -> service.create(HOST, CreateRoomRequest.defaults()))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.ACTIVE_MATCH);

            InOrder order = inOrder(playerDirectory, matchRepository);
            order.verify(playerDirectory).lockPlayer(HOST);
            order.verify(matchRepository).findActiveMatchOf(HOST);
            verify(roomRepository, never()).saveAndFlush(any());
        }

        @Test
        void userAlreadyInARoomIsConflict() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            when(matchRepository.findActiveMatchOf(HOST)).thenReturn(Optional.empty());
            when(roomRepository.findActiveRoomOf(HOST)).thenReturn(Optional.of(waitingRoom()));

            assertThatThrownBy(() -> service.create(HOST, CreateRoomRequest.defaults()))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.ACTIVE_ROOM);
        }

        @Test
        void userSearchingInTheQueueIsConflict() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            when(matchRepository.findActiveMatchOf(HOST)).thenReturn(Optional.empty());
            when(roomRepository.findActiveRoomOf(HOST)).thenReturn(Optional.empty());
            when(queueRepository.findByUserId(HOST)).thenReturn(Optional.of(searchingEntry(HOST, LATER.minusSeconds(20))));

            assertThatThrownBy(() -> service.create(HOST, CreateRoomRequest.defaults()))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.IN_QUEUE);
        }

        @Test
        void aSearchingEntryPastItsThreeMinutesNoLongerBlocks() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            when(matchRepository.findActiveMatchOf(HOST)).thenReturn(Optional.empty());
            when(roomRepository.findActiveRoomOf(HOST)).thenReturn(Optional.empty());
            when(queueRepository.findByUserId(HOST)).thenReturn(Optional.of(searchingEntry(HOST, LATER.minusSeconds(180))));
            when(codeGenerator.next()).thenReturn(CODE);
            when(roomRepository.saveAndFlush(any(PrivateRoom.class))).thenAnswer(invocation -> invocation.getArgument(0));

            assertThat(service.create(HOST, CreateRoomRequest.defaults()).status()).isEqualTo(PrivateRoomStatus.WAITING);
        }

        @Test
        void turnBasedRoomStoresItsModeAndTheLengthOfSixTurns() {
            // Task #27: durationMinutes does not apply to TURN_BASED, the turn rules set the length (6 × 10').
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            notBusy(HOST);
            when(codeGenerator.next()).thenReturn(CODE);
            when(roomRepository.saveAndFlush(any(PrivateRoom.class))).thenAnswer(invocation -> invocation.getArgument(0));

            RoomResponse room = service.create(HOST, new CreateRoomRequest(15, true, RoomMode.TURN_BASED));

            assertThat(room.mode()).isEqualTo(RoomMode.TURN_BASED);
            assertThat(room.durationMinutes()).isEqualTo(TurnBasedRules.MATCH_DURATION_MINUTES).isEqualTo(60);
            assertThat(room.hostRankedAgreed()).isTrue();
            assertThat(room.isRanked()).isFalse();
            assertThat(room.status()).isEqualTo(PrivateRoomStatus.WAITING);
        }

        @Test
        void unknownUserIsUnauthenticated() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> service.create(HOST, CreateRoomRequest.defaults()))
                    .isInstanceOf(UnauthenticatedPlayerException.class);
        }

        @Test
        void codeTakenBetweenCheckAndInsertIsConflict() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            notBusy(HOST);
            when(codeGenerator.next()).thenReturn(CODE);
            when(roomRepository.saveAndFlush(any(PrivateRoom.class)))
                    .thenThrow(new DataIntegrityViolationException("uq room_code"));

            assertThatThrownBy(() -> service.create(HOST, CreateRoomRequest.defaults()))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.CODE_COLLISION);
        }

        @Test
        void givesUpAfterTenCollisionsInARow() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            notBusy(HOST);
            when(codeGenerator.next()).thenReturn(CODE);
            when(roomRepository.existsByRoomCode(CODE)).thenReturn(true);

            assertThatThrownBy(() -> service.create(HOST, CreateRoomRequest.defaults()))
                    .isInstanceOf(IllegalStateException.class);
            verify(codeGenerator, times(PrivateRoomService.MAX_CODE_ATTEMPTS)).next();
        }
    }

    @Nested
    class Get {

        @Test
        void anyUserCanViewARoomByItsCodeInAnyCase() {
            when(roomRepository.findByRoomCode(CODE)).thenReturn(Optional.of(roomWithGuest()));

            RoomResponse room = service.get(" a3b7k9", OUTSIDER, IP);

            assertThat(room.roomCode()).isEqualTo(CODE);
            assertThat(room.guestId()).isEqualTo(GUEST);
            verify(guessLimiter).checkAllowed(OUTSIDER, IP);
            verify(guessLimiter, never()).recordMiss(OUTSIDER, IP);
        }

        @Test
        void unknownCodeIsNotFoundAndCountsAsAGuess() {
            when(roomRepository.findByRoomCode("ZZZZZZ")).thenReturn(Optional.empty());

            Throwable thrown = catchThrowable(() -> service.get("ZZZZZZ", OUTSIDER, IP));

            assertApiError(thrown, HttpStatus.NOT_FOUND, PrivateRoomService.ROOM_NOT_FOUND);
            verify(guessLimiter).recordMiss(OUTSIDER, IP);
        }

        @Test
        void overTheGuessLimitIsTooManyRequestsWithoutTouchingTheDatabase() {
            doThrow(new RoomCodeGuessLimitException(30)).when(guessLimiter).checkAllowed(OUTSIDER, IP);

            assertThatThrownBy(() -> service.get(CODE, OUTSIDER, IP)).isInstanceOf(RoomCodeGuessLimitException.class);
            verifyNoInteractions(roomRepository);
        }
    }

    @Nested
    class Join {

        @Test
        void guestJoinsAndThePlayerJoinedMessageCarriesTheirDisplayName() {
            PrivateRoom room = waitingRoom();
            when(playerDirectory.lockPlayer(GUEST)).thenReturn(Optional.of(GUEST_PLAYER));
            roomLocked(room);
            when(kickRepository.existsByRoomIdAndUserId(ROOM_ID, GUEST)).thenReturn(false);
            notBusy(GUEST);

            RoomResponse response = service.join("a3b7k9 ", GUEST, IP);

            assertThat(response.guestId()).isEqualTo(GUEST);
            assertThat(response.status()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(room.getLastActivityAt()).isEqualTo(LATER);
            assertThat(publishedRoomMessage()).isEqualTo(new RoomTopicMessage(CODE, RoomTopicPayloads.PLAYER_JOINED,
                    new RoomTopicPayloads.PlayerJoined(CODE, GUEST, "Coder B")));
        }

        @Test
        void rateLimitThenUserLockThenRoomLock() {
            when(playerDirectory.lockPlayer(GUEST)).thenReturn(Optional.of(GUEST_PLAYER));
            roomLocked(waitingRoom());
            when(kickRepository.existsByRoomIdAndUserId(ROOM_ID, GUEST)).thenReturn(false);
            notBusy(GUEST);

            service.join(CODE, GUEST, IP);

            InOrder order = inOrder(guessLimiter, playerDirectory, roomRepository);
            order.verify(guessLimiter).checkAllowed(GUEST, IP);
            order.verify(playerDirectory).lockPlayer(GUEST);
            order.verify(roomRepository).findByRoomCodeForUpdate(CODE);
        }

        @Test
        void overTheGuessLimitIsTooManyRequestsBeforeAnyLock() {
            doThrow(new RoomCodeGuessLimitException(12)).when(guessLimiter).checkAllowed(GUEST, IP);

            assertThatThrownBy(() -> service.join(CODE, GUEST, IP))
                    .isInstanceOfSatisfying(RoomCodeGuessLimitException.class,
                            ex -> assertThat(ex.getRetryAfterSeconds()).isEqualTo(12));
            verifyNoInteractions(playerDirectory, roomRepository);
        }

        @Test
        void unknownCodeIsNotFoundAndCountsAsAGuess() {
            when(playerDirectory.lockPlayer(GUEST)).thenReturn(Optional.of(GUEST_PLAYER));
            when(roomRepository.findByRoomCodeForUpdate("ZZZZZZ")).thenReturn(Optional.empty());

            Throwable thrown = catchThrowable(() -> service.join("ZZZZZZ", GUEST, IP));

            assertApiError(thrown, HttpStatus.NOT_FOUND, PrivateRoomService.ROOM_NOT_FOUND);
            verify(guessLimiter).recordMiss(GUEST, IP);
        }

        @Test
        void kickedUserIsForbidden() {
            when(playerDirectory.lockPlayer(GUEST)).thenReturn(Optional.of(GUEST_PLAYER));
            roomLocked(waitingRoom());
            when(kickRepository.existsByRoomIdAndUserId(ROOM_ID, GUEST)).thenReturn(true);

            Throwable thrown = catchThrowable(() -> service.join(CODE, GUEST, IP));

            assertApiError(thrown, HttpStatus.FORBIDDEN, PrivateRoomService.KICKED);
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void hostJoiningOwnRoomIsBadRequest() {
            when(playerDirectory.lockPlayer(HOST)).thenReturn(Optional.of(HOST_PLAYER));
            roomLocked(waitingRoom());
            when(kickRepository.existsByRoomIdAndUserId(ROOM_ID, HOST)).thenReturn(false);

            Throwable thrown = catchThrowable(() -> service.join(CODE, HOST, IP));

            assertApiError(thrown, HttpStatus.BAD_REQUEST, PrivateRoom.HOST_SELF_JOIN);
        }

        @Test
        void fullRoomIsConflict() {
            when(playerDirectory.lockPlayer(OUTSIDER)).thenReturn(Optional.of(new PlayerSnapshot(OUTSIDER, "C", 1300)));
            roomLocked(roomWithGuest());
            when(kickRepository.existsByRoomIdAndUserId(ROOM_ID, OUTSIDER)).thenReturn(false);

            assertThatThrownBy(() -> service.join(CODE, OUTSIDER, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoom.ROOM_FULL);
        }

        @Test
        void closedRoomIsConflict() {
            PrivateRoom closed = waitingRoom();
            closed.close(NOW);
            when(playerDirectory.lockPlayer(GUEST)).thenReturn(Optional.of(GUEST_PLAYER));
            roomLocked(closed);
            when(kickRepository.existsByRoomIdAndUserId(ROOM_ID, GUEST)).thenReturn(false);

            assertThatThrownBy(() -> service.join(CODE, GUEST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoom.NOT_OPEN);
        }

        @Test
        void userBusyElsewhereIsConflictAndTheRoomIsUnchanged() {
            PrivateRoom room = waitingRoom();
            when(playerDirectory.lockPlayer(GUEST)).thenReturn(Optional.of(GUEST_PLAYER));
            roomLocked(room);
            when(kickRepository.existsByRoomIdAndUserId(ROOM_ID, GUEST)).thenReturn(false);
            when(matchRepository.findActiveMatchOf(GUEST)).thenReturn(Optional.of(activeMatch()));

            assertThatThrownBy(() -> service.join(CODE, GUEST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.ACTIVE_MATCH);
            assertThat(room.getGuestId()).isNull();
        }

        @Test
        void joiningAgainAsTheCurrentGuestIsANoOp() {
            PrivateRoom room = roomWithGuest();
            when(playerDirectory.lockPlayer(GUEST)).thenReturn(Optional.of(GUEST_PLAYER));
            roomLocked(room);

            assertThat(service.join(CODE, GUEST, IP).guestId()).isEqualTo(GUEST);
            assertThat(room.getLastActivityAt()).isEqualTo(NOW);
            verifyNoInteractions(eventPublisher, kickRepository);
        }
    }

    @Nested
    class Leave {

        @Test
        void guestLeavingResetsTheLobby() {
            PrivateRoom room = readyRoom();
            roomLocked(room);

            RoomLeaveResponse response = service.leave(CODE, GUEST, IP);

            assertThat(response).isEqualTo(new RoomLeaveResponse(CODE, GUEST, "LEFT", PrivateRoomStatus.WAITING));
            assertThat(room.getGuestId()).isNull();
            assertThat(room.isHostReady()).isFalse();
            assertThat(publishedRoomMessage()).isEqualTo(new RoomTopicMessage(CODE, RoomTopicPayloads.PLAYER_LEFT,
                    new RoomTopicPayloads.PlayerLeft(CODE, GUEST, "GUEST", PrivateRoomStatus.WAITING)));
        }

        @Test
        void hostLeavingClosesTheRoom() {
            PrivateRoom room = roomWithGuest();
            roomLocked(room);

            RoomLeaveResponse response = service.leave(CODE, HOST, IP);

            assertThat(response.roomStatus()).isEqualTo(PrivateRoomStatus.CLOSED);
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.CLOSED);
            assertThat(publishedRoomMessage()).isEqualTo(new RoomTopicMessage(CODE, RoomTopicPayloads.PLAYER_LEFT,
                    new RoomTopicPayloads.PlayerLeft(CODE, HOST, "HOST", PrivateRoomStatus.CLOSED)));
        }

        @Test
        void outsiderIsForbidden() {
            roomLocked(roomWithGuest());

            Throwable thrown = catchThrowable(() -> service.leave(CODE, OUTSIDER, IP));

            assertApiError(thrown, HttpStatus.FORBIDDEN, PrivateRoomService.NOT_A_MEMBER);
        }

        @Test
        void cannotLeaveOnceTheMatchStarted() {
            roomLocked(roomInStatus(PrivateRoomStatus.IN_PROGRESS));

            assertThatThrownBy(() -> service.leave(CODE, GUEST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.ROOM_STARTED);
        }

        @Test
        void leavingARoomThatIsAlreadyOverIsANoOp() {
            PrivateRoom room = roomInStatus(PrivateRoomStatus.FINISHED);
            roomLocked(room);

            assertThat(service.leave(CODE, GUEST, IP).roomStatus()).isEqualTo(PrivateRoomStatus.FINISHED);
            assertThat(room.getGuestId()).isEqualTo(GUEST);
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void unknownCodeIsNotFoundAndCountsAsAGuess() {
            when(roomRepository.findByRoomCodeForUpdate(CODE)).thenReturn(Optional.empty());

            Throwable thrown = catchThrowable(() -> service.leave(CODE, GUEST, IP));

            assertApiError(thrown, HttpStatus.NOT_FOUND, PrivateRoomService.ROOM_NOT_FOUND);
            verify(guessLimiter).recordMiss(GUEST, IP);
        }
    }

    @Nested
    class Kick {

        @Test
        void hostKicksTheGuestWhoIsRecordedAsKicked() {
            PrivateRoom room = readyRoom();
            roomLocked(room);
            when(playerDirectory.findPlayer(GUEST)).thenReturn(Optional.of(GUEST_PLAYER));

            RoomKickResponse response = service.kick(CODE, HOST, IP);

            assertThat(response).isEqualTo(new RoomKickResponse(CODE, GUEST, "Guest has been kicked"));
            assertThat(room.getGuestId()).isNull();
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            ArgumentCaptor<PrivateRoomKick> kick = ArgumentCaptor.forClass(PrivateRoomKick.class);
            verify(kickRepository).save(kick.capture());
            assertThat(kick.getValue().getRoomId()).isEqualTo(ROOM_ID);
            assertThat(kick.getValue().getUserId()).isEqualTo(GUEST);
            assertThat(kick.getValue().getKickedAt()).isEqualTo(LATER);
            assertThat(publishedRoomMessage()).isEqualTo(new RoomTopicMessage(CODE, RoomTopicPayloads.PLAYER_KICKED,
                    new RoomTopicPayloads.PlayerKicked(CODE, GUEST, "Coder B", PrivateRoomStatus.WAITING)));
        }

        @Test
        void guestCannotKick() {
            roomLocked(roomWithGuest());

            Throwable thrown = catchThrowable(() -> service.kick(CODE, GUEST, IP));

            assertApiError(thrown, HttpStatus.FORBIDDEN, PrivateRoomService.HOST_ONLY);
            verifyNoInteractions(kickRepository);
        }

        @Test
        void outsiderCannotKick() {
            roomLocked(roomWithGuest());

            Throwable thrown = catchThrowable(() -> service.kick(CODE, OUTSIDER, IP));

            assertApiError(thrown, HttpStatus.FORBIDDEN, PrivateRoomService.NOT_A_MEMBER);
        }

        @Test
        void nothingToKickIsBadRequest() {
            roomLocked(waitingRoom());

            Throwable thrown = catchThrowable(() -> service.kick(CODE, HOST, IP));

            assertApiError(thrown, HttpStatus.BAD_REQUEST, PrivateRoom.NOTHING_TO_KICK);
            verifyNoInteractions(kickRepository);
        }

        @Test
        void cannotKickOnceTheMatchStarted() {
            roomLocked(roomInStatus(PrivateRoomStatus.IN_PROGRESS));

            assertThatThrownBy(() -> service.kick(CODE, HOST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.ROOM_STARTED);
        }
    }

    @Nested
    class ReadyAndConsent {

        @Test
        void secondPlayerReadyMakesTheRoomReadyAndBroadcastsTheResponse() {
            PrivateRoom room = roomWithGuest();
            room.setReady(HOST, true, NOW);
            roomLocked(room);

            RoomReadyResponse response = service.ready(CODE, GUEST, IP, true);

            assertThat(response).isEqualTo(new RoomReadyResponse(CODE, true, true, PrivateRoomStatus.READY));
            assertThat(publishedRoomMessage())
                    .isEqualTo(new RoomTopicMessage(CODE, RoomTopicPayloads.ROOM_READY_UPDATED, response));
        }

        @Test
        void outsiderCannotToggleReady() {
            roomLocked(roomWithGuest());

            Throwable thrown = catchThrowable(
                    () -> service.ready(CODE, OUTSIDER, IP, true));

            assertApiError(thrown, HttpStatus.FORBIDDEN, PrivateRoomService.NOT_A_MEMBER);
        }

        @Test
        void readyWithoutGuestIsConflict() {
            roomLocked(waitingRoom());

            assertThatThrownBy(() -> service.ready(CODE, HOST, IP, true))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoom.NO_GUEST);
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void bothConsentsMakeTheRoomRankedAndResetReadiness() {
            PrivateRoom room = readyRoom();
            room.setRankedConsent(HOST, true, NOW);
            roomLocked(room);

            RankedConsentResponse response = service.rankedConsent(CODE, GUEST, IP, true);

            assertThat(response).isEqualTo(new RankedConsentResponse(CODE, true, true, true, false, false,
                    PrivateRoomStatus.WAITING));
            assertThat(publishedRoomMessage())
                    .isEqualTo(new RoomTopicMessage(CODE, RoomTopicPayloads.RANKED_CONSENT_UPDATED, response));
        }

        @Test
        void consentAfterTheStartIsConflict() {
            roomLocked(roomInStatus(PrivateRoomStatus.IN_PROGRESS));

            assertThatThrownBy(() -> service.rankedConsent(CODE, GUEST, IP, true))
                    .isInstanceOf(MatchConflictException.class);
        }
    }

    @Nested
    class Start {

        private void startable(PrivateRoom room) {
            roomLocked(room);
            when(matchRepository.findActiveMatchOf(HOST)).thenReturn(Optional.empty());
            when(matchRepository.findActiveMatchOf(GUEST)).thenReturn(Optional.empty());
            when(playerDirectory.findPlayers(List.of(HOST, GUEST)))
                    .thenReturn(Map.of(HOST, HOST_PLAYER, GUEST, GUEST_PLAYER));
        }

        @Test
        void hostStartsAReadyRoomIntoAnInProgressPrivateRoomMatch() {
            PrivateRoom room = readyRoom();
            startable(room);
            when(problemSelector.selectProblem(HOST, 1200, GUEST, 1240)).thenReturn(Optional.of(5L));
            when(matchRepository.saveAndFlush(any(Match.class))).thenAnswer(invocation -> {
                Match saved = invocation.getArgument(0);
                saved.setId(50L);
                return saved;
            });

            RoomStartResponse response = service.start(CODE, HOST, IP);

            assertThat(response).isEqualTo(new RoomStartResponse(CODE, 50L, PrivateRoomStatus.IN_PROGRESS,
                    "Match started"));
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.IN_PROGRESS);

            ArgumentCaptor<Match> saved = ArgumentCaptor.forClass(Match.class);
            verify(matchRepository).saveAndFlush(saved.capture());
            Match match = saved.getValue();
            assertThat(match.getMode()).isEqualTo(MatchMode.PRIVATE_ROOM);
            assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
            assertThat(match.isRanked()).isFalse();
            assertThat(match.getPrivateRoomId()).isEqualTo(ROOM_ID);
            assertThat(match.getPlayerAId()).isEqualTo(HOST);
            assertThat(match.getPlayerBId()).isEqualTo(GUEST);
            assertThat(match.getPlayerAEloBefore()).isEqualTo(1200);
            assertThat(match.getPlayerBEloBefore()).isEqualTo(1240);
            assertThat(match.getProblemId()).isEqualTo(5L);
            assertThat(match.getDurationSeconds()).isEqualTo(1800);
            assertThat(match.getStartedAt()).isEqualTo(LATER);

            ArgumentCaptor<Object> events = ArgumentCaptor.forClass(Object.class);
            verify(eventPublisher, times(2)).publishEvent(events.capture());
            assertThat(events.getAllValues()).containsExactly(
                    new MatchTopicMessage(50L, MatchTopicPayloads.MATCH_STARTED, new MatchTopicPayloads.MatchStarted(
                            50L, 5L, MatchMode.PRIVATE_ROOM, LATER, LATER.plusSeconds(1800), 1800)),
                    new RoomTopicMessage(CODE, RoomTopicPayloads.ROOM_MATCH_STARTED,
                            new RoomTopicPayloads.RoomMatchStarted(CODE, 50L, MatchMode.PRIVATE_ROOM,
                                    PrivateRoomStatus.IN_PROGRESS)));
            // A SOLO room has no turns.
            verifyNoInteractions(turnEngine);
        }

        @Test
        void turnBasedRoomStartsATurnBasedMatchAndThenOpensItsFirstTurn() {
            PrivateRoom room = readyTurnBasedRoom();
            startable(room);
            when(problemSelector.selectProblem(HOST, 1200, GUEST, 1240)).thenReturn(Optional.of(5L));
            when(matchRepository.saveAndFlush(any(Match.class))).thenAnswer(invocation -> {
                Match saved = invocation.getArgument(0);
                saved.setId(52L);
                return saved;
            });

            RoomStartResponse response = service.start(CODE, HOST, IP);

            assertThat(response.matchId()).isEqualTo(52L);
            ArgumentCaptor<Match> saved = ArgumentCaptor.forClass(Match.class);
            verify(matchRepository).saveAndFlush(saved.capture());
            Match match = saved.getValue();
            assertThat(match.getMode()).isEqualTo(MatchMode.TURN_BASED);
            assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
            assertThat(match.getDurationSeconds()).isEqualTo(TurnBasedRules.MATCH_DURATION_SECONDS).isEqualTo(3600);
            // MATCH_STARTED first, then turn 1 (its TURN_CHANGED is published by the turn engine).
            InOrder order = inOrder(eventPublisher, turnEngine);
            order.verify(eventPublisher).publishEvent(new MatchTopicMessage(52L, MatchTopicPayloads.MATCH_STARTED,
                    new MatchTopicPayloads.MatchStarted(52L, 5L, MatchMode.TURN_BASED, LATER,
                            LATER.plusSeconds(3600), 3600)));
            order.verify(turnEngine).openFirstTurn(match, LATER);
            verify(eventPublisher).publishEvent(new RoomTopicMessage(CODE, RoomTopicPayloads.ROOM_MATCH_STARTED,
                    new RoomTopicPayloads.RoomMatchStarted(CODE, 52L, MatchMode.TURN_BASED,
                            PrivateRoomStatus.IN_PROGRESS)));
        }

        @Test
        void rankedRoomStartsARankedMatch() {
            PrivateRoom room = roomWithGuest();
            room.setRankedConsent(HOST, true, NOW);
            room.setRankedConsent(GUEST, true, NOW);
            room.setReady(HOST, true, NOW);
            room.setReady(GUEST, true, NOW);
            startable(room);
            when(problemSelector.selectProblem(HOST, 1200, GUEST, 1240)).thenReturn(Optional.of(5L));
            when(matchRepository.saveAndFlush(any(Match.class))).thenAnswer(invocation -> {
                Match saved = invocation.getArgument(0);
                saved.setId(51L);
                return saved;
            });

            service.start(CODE, HOST, IP);

            ArgumentCaptor<Match> saved = ArgumentCaptor.forClass(Match.class);
            verify(matchRepository).saveAndFlush(saved.capture());
            assertThat(saved.getValue().isRanked()).isTrue();
        }

        @Test
        void waitingRoomCannotStart() {
            roomLocked(roomWithGuest());

            assertThatThrownBy(() -> service.start(CODE, HOST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoom.NOT_READY);
            verify(matchRepository, never()).saveAndFlush(any());
        }

        @Test
        void startedRoomCannotStartAgain() {
            roomLocked(roomInStatus(PrivateRoomStatus.IN_PROGRESS));

            assertThatThrownBy(() -> service.start(CODE, HOST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.ROOM_STARTED);
        }

        @Test
        void onlyTheHostStarts() {
            roomLocked(readyRoom());

            Throwable thrown = catchThrowable(() -> service.start(CODE, GUEST, IP));

            assertApiError(thrown, HttpStatus.FORBIDDEN, PrivateRoomService.HOST_ONLY);
        }

        @Test
        void noEligibleProblemIsConflictAndTheRoomStaysReady() {
            PrivateRoom room = readyRoom();
            startable(room);
            when(problemSelector.selectProblem(HOST, 1200, GUEST, 1240)).thenReturn(Optional.empty());

            assertThatThrownBy(() -> service.start(CODE, HOST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.NO_PROBLEM);
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.READY);
            verify(matchRepository, never()).saveAndFlush(any());
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void aHostWithAnActiveMatchBlocksTheStart() {
            roomLocked(readyRoom());
            when(matchRepository.findActiveMatchOf(HOST)).thenReturn(Optional.of(activeMatch()));

            assertThatThrownBy(() -> service.start(CODE, HOST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.PLAYER_BUSY);
            verify(matchRepository, never()).saveAndFlush(any(Match.class));
        }

        @Test
        void aPlayerMissingFromTheDirectoryStopsTheStartWithoutCreatingAMatch() {
            PrivateRoom room = readyRoom();
            roomLocked(room);
            when(matchRepository.findActiveMatchOf(HOST)).thenReturn(Optional.empty());
            when(matchRepository.findActiveMatchOf(GUEST)).thenReturn(Optional.empty());
            when(playerDirectory.findPlayers(List.of(HOST, GUEST))).thenReturn(Map.of(HOST, HOST_PLAYER));

            assertThatThrownBy(() -> service.start(CODE, HOST, IP)).isInstanceOf(IllegalStateException.class);

            verify(matchRepository, never()).saveAndFlush(any(Match.class));
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.READY);
        }

        @Test
        void aPlayerWithAnActiveMatchBlocksTheStart() {
            roomLocked(readyRoom());
            when(matchRepository.findActiveMatchOf(HOST)).thenReturn(Optional.empty());
            when(matchRepository.findActiveMatchOf(GUEST)).thenReturn(Optional.of(activeMatch()));

            assertThatThrownBy(() -> service.start(CODE, HOST, IP))
                    .isInstanceOf(MatchConflictException.class)
                    .hasMessage(PrivateRoomService.PLAYER_BUSY);
        }
    }

    @Nested
    class Expiry {

        @Test
        void roomIdleForFifteenMinutesIsClosedWithRoomExpired() {
            PrivateRoom room = roomWithGuest();
            when(roomRepository.findByIdForUpdate(ROOM_ID)).thenReturn(Optional.of(room));
            PrivateRoomService at = serviceAt(NOW.plusSeconds(15 * 60));

            assertThat(at.expireIfIdle(ROOM_ID)).isTrue();

            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.CLOSED);
            assertThat(publishedRoomMessage()).isEqualTo(new RoomTopicMessage(CODE, RoomTopicPayloads.ROOM_EXPIRED,
                    new RoomTopicPayloads.RoomExpired(CODE, PrivateRoomStatus.CLOSED, "INACTIVITY_TIMEOUT")));
        }

        @Test
        void roomActiveSinceTheSweepListedItIsLeftOpen() {
            PrivateRoom room = roomWithGuest();
            when(roomRepository.findByIdForUpdate(ROOM_ID)).thenReturn(Optional.of(room));

            assertThat(serviceAt(NOW.plusSeconds(15 * 60 - 1)).expireIfIdle(ROOM_ID)).isFalse();
            assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.WAITING);
            verifyNoInteractions(eventPublisher);
        }

        @Test
        void startedOrMissingRoomsAreIgnored() {
            when(roomRepository.findByIdForUpdate(ROOM_ID))
                    .thenReturn(Optional.of(roomInStatus(PrivateRoomStatus.IN_PROGRESS)), Optional.empty());
            PrivateRoomService at = serviceAt(NOW.plusSeconds(3600));

            assertThat(at.expireIfIdle(ROOM_ID)).isFalse();
            assertThat(at.expireIfIdle(ROOM_ID)).isFalse();
            verifyNoInteractions(eventPublisher);
        }

        private PrivateRoomService serviceAt(Instant now) {
            return new PrivateRoomService(roomRepository, kickRepository, matchRepository, queueRepository,
                    playerDirectory, problemSelector, codeGenerator, guessLimiter, turnEngine, eventPublisher,
                    clockAt(now));
        }
    }

    /** Any active match: only its presence matters to the busy checks. */
    private static Match activeMatch() {
        Match match = Match.soloRankedReadyCheck(GUEST, 1240, OUTSIDER, 1300, null, NOW, NOW.plusSeconds(15));
        ReflectionTestUtils.setField(match, "id", 99L);
        return match;
    }
}
