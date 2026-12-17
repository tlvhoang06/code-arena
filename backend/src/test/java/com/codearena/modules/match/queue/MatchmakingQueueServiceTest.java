package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.entity.RoomMode;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.queue.dto.ActiveSessionResponse;
import com.codearena.modules.match.queue.dto.OpponentView;
import com.codearena.modules.match.queue.dto.QueueJoinResponse;
import com.codearena.modules.match.queue.dto.QueueLeaveResponse;
import com.codearena.modules.match.queue.dto.QueueStatusResponse;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static com.codearena.modules.match.queue.QueueTestData.inProgressMatch;
import static com.codearena.modules.match.queue.QueueTestData.readyMatch;
import static com.codearena.modules.match.queue.QueueTestData.searching;
import static com.codearena.modules.match.queue.QueueTestData.withStatus;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MatchmakingQueueServiceTest {

    private static final long USER_ID = 1L;
    private static final long OPPONENT_ID = 2L;

    @Mock
    private QueueRegistrar queueRegistrar;
    @Mock
    private MatchmakingEngine matchmakingEngine;
    @Mock
    private MatchmakingQueueRepository queueRepository;
    @Mock
    private MatchRepository matchRepository;
    @Mock
    private PrivateRoomRepository privateRoomRepository;
    @Mock
    private PlayerDirectory playerDirectory;

    private MatchmakingQueueService service;

    @BeforeEach
    void setUp() {
        service = new MatchmakingQueueService(queueRegistrar, matchmakingEngine, queueRepository, matchRepository,
                privateRoomRepository, playerDirectory, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    @Nested
    class Join {

        @Test
        void returnsSearchingEntryWhenNoOpponentYet() {
            when(queueRegistrar.register(USER_ID, NOW)).thenReturn(searching(1L, USER_ID, 1350, NOW));
            when(matchmakingEngine.pairPlayers()).thenReturn(MatchingCycleResult.empty());

            QueueJoinResponse response = service.join(USER_ID);

            assertThat(response).isEqualTo(new QueueJoinResponse(1L, USER_ID, 1350, 100, QueueStatus.SEARCHING,
                    NOW, NOW.plusSeconds(180), null));
        }

        @Test
        void returnsMatchIdWhenPairedImmediately() {
            when(queueRegistrar.register(USER_ID, NOW)).thenReturn(searching(1L, USER_ID, 1350, NOW));
            Match match = readyMatch(42L, OPPONENT_ID, 1300, USER_ID, 1350, NOW);
            when(matchmakingEngine.pairPlayers()).thenReturn(new MatchingCycleResult(List.of(match)));

            QueueJoinResponse response = service.join(USER_ID);

            assertThat(response.status()).isEqualTo(QueueStatus.MATCHED);
            assertThat(response.matchId()).isEqualTo(42L);
        }

        @Test
        void ignoresMatchesOfOtherPlayersCreatedInTheSameSweep() {
            when(queueRegistrar.register(USER_ID, NOW)).thenReturn(searching(1L, USER_ID, 1350, NOW));
            Match others = readyMatch(43L, 7L, 1500, 8L, 1500, NOW);
            when(matchmakingEngine.pairPlayers()).thenReturn(new MatchingCycleResult(List.of(others)));

            QueueJoinResponse response = service.join(USER_ID);

            assertThat(response.status()).isEqualTo(QueueStatus.SEARCHING);
            assertThat(response.matchId()).isNull();
        }

        @Test
        void staysSearchingWhenImmediateSweepFails() {
            when(queueRegistrar.register(USER_ID, NOW)).thenReturn(searching(1L, USER_ID, 1350, NOW));
            when(matchmakingEngine.pairPlayers()).thenThrow(new IllegalStateException("db hiccup"));

            QueueJoinResponse response = service.join(USER_ID);

            assertThat(response.status()).isEqualTo(QueueStatus.SEARCHING);
            assertThat(response.queueId()).isEqualTo(1L);
        }

        @Test
        void reportsMatchedWhenAnotherSweepPairedTheUserBetweenRegisterAndOwnSweep() {
            when(queueRegistrar.register(USER_ID, NOW)).thenReturn(searching(1L, USER_ID, 1350, NOW));
            when(matchmakingEngine.pairPlayers()).thenReturn(MatchingCycleResult.empty());
            when(queueRegistrar.findPairedMatchId(USER_ID)).thenReturn(Optional.of(42L));

            QueueJoinResponse response = service.join(USER_ID);

            assertThat(response).isEqualTo(new QueueJoinResponse(1L, USER_ID, 1350, 100, QueueStatus.MATCHED,
                    NOW, NOW.plusSeconds(180), 42L));
        }

        @Test
        void reportsMatchedWhenOwnSweepFailsButAnotherSweepPairedTheUser() {
            when(queueRegistrar.register(USER_ID, NOW)).thenReturn(searching(1L, USER_ID, 1350, NOW));
            when(matchmakingEngine.pairPlayers()).thenThrow(new IllegalStateException("db hiccup"));
            when(queueRegistrar.findPairedMatchId(USER_ID)).thenReturn(Optional.of(42L));

            QueueJoinResponse response = service.join(USER_ID);

            assertThat(response.status()).isEqualTo(QueueStatus.MATCHED);
            assertThat(response.matchId()).isEqualTo(42L);
        }

        @Test
        void skipsReReadWhenOwnSweepPairedTheUser() {
            when(queueRegistrar.register(USER_ID, NOW)).thenReturn(searching(1L, USER_ID, 1350, NOW));
            Match match = readyMatch(42L, OPPONENT_ID, 1300, USER_ID, 1350, NOW);
            when(matchmakingEngine.pairPlayers()).thenReturn(new MatchingCycleResult(List.of(match)));

            service.join(USER_ID);

            verify(queueRegistrar, never()).findPairedMatchId(USER_ID);
        }

        @Test
        void staysSearchingWhenReReadFails() {
            when(queueRegistrar.register(USER_ID, NOW)).thenReturn(searching(1L, USER_ID, 1350, NOW));
            when(matchmakingEngine.pairPlayers()).thenReturn(MatchingCycleResult.empty());
            when(queueRegistrar.findPairedMatchId(USER_ID)).thenThrow(new IllegalStateException("lock timeout"));

            QueueJoinResponse response = service.join(USER_ID);

            assertThat(response.status()).isEqualTo(QueueStatus.SEARCHING);
            assertThat(response.matchId()).isNull();
        }

        @Test
        void propagatesConflictWithoutSweeping() {
            when(queueRegistrar.register(USER_ID, NOW))
                    .thenThrow(new MatchConflictException("User already has an active match"));

            assertThatThrownBy(() -> service.join(USER_ID)).isInstanceOf(MatchConflictException.class);
            verifyNoInteractions(matchmakingEngine);
        }
    }

    @Nested
    class Leave {

        @Test
        void cancelsSearchingEntry() {
            MatchmakingQueueEntry entry = searching(1L, USER_ID, 1350, NOW.minusSeconds(10));
            when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(entry));

            QueueLeaveResponse response = service.leave(USER_ID);

            assertThat(entry.getStatus()).isEqualTo(QueueStatus.CANCELLED);
            assertThat(response).isEqualTo(new QueueLeaveResponse("Left matchmaking queue", USER_ID));
        }

        @Test
        void keepsMatchedEntryUntouched() {
            MatchmakingQueueEntry entry = withStatus(1L, USER_ID, 1350, NOW.minusSeconds(10), QueueStatus.MATCHED);
            when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(entry));

            service.leave(USER_ID);

            assertThat(entry.getStatus()).isEqualTo(QueueStatus.MATCHED);
        }

        @Test
        void isIdempotentWhenNotInQueue() {
            when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.empty());

            assertThat(service.leave(USER_ID).userId()).isEqualTo(USER_ID);
        }
    }

    @Nested
    class Status {

        @Test
        void searchingReportsWaitedSecondsAndWidenedTolerance() {
            when(queueRepository.findByUserId(USER_ID))
                    .thenReturn(Optional.of(searching(1L, USER_ID, 1350, NOW.minusSeconds(30))));

            QueueStatusResponse status = service.getStatus(USER_ID);

            assertThat(status.inQueue()).isTrue();
            assertThat(status.status()).isEqualTo(QueueStatus.SEARCHING);
            assertThat(status.queueId()).isEqualTo(1L);
            assertThat(status.eloRating()).isEqualTo(1350);
            assertThat(status.waitedSeconds()).isEqualTo(30);
            assertThat(status.currentTolerance()).isEqualTo(200);
            assertThat(status.expiresAt()).isEqualTo(NOW.plusSeconds(150));
            assertThat(status.matchId()).isNull();
        }

        @Test
        void searchingPastExpiryIsReportedAsExpired() {
            when(queueRepository.findByUserId(USER_ID))
                    .thenReturn(Optional.of(searching(1L, USER_ID, 1350, NOW.minusSeconds(180))));

            assertThat(service.getStatus(USER_ID)).isEqualTo(QueueStatusResponse.expired());
        }

        @Test
        void matchedReportsMatchIdOfTheActiveMatch() {
            MatchmakingQueueEntry entry = withStatus(1L, USER_ID, 1350, NOW.minusSeconds(40), QueueStatus.MATCHED);
            when(queueRepository.findByUserId(USER_ID)).thenReturn(Optional.of(entry));
            Match match = readyMatch(42L, USER_ID, 1350, OPPONENT_ID, 1280, NOW.minusSeconds(5));
            when(matchRepository.findByPlayerAndModeCreatedSince(USER_ID, MatchMode.SOLO_RANKED, entry.getJoinedAt()))
                    .thenReturn(List.of(match));

            QueueStatusResponse status = service.getStatus(USER_ID);

            assertThat(status.inQueue()).isFalse();
            assertThat(status.status()).isEqualTo(QueueStatus.MATCHED);
            assertThat(status.matchId()).isEqualTo(42L);
            assertThat(status.matchStatus()).isEqualTo(MatchStatus.READY);
            assertThat(status.readyDeadlineAt()).isEqualTo(NOW.plusSeconds(10));
        }

        @Test
        void matchedButMatchAlreadyFinishedIsNotInQueue() {
            MatchmakingQueueEntry entry = withStatus(1L, USER_ID, 1350, NOW.minusSeconds(40), QueueStatus.MATCHED);
            when(queueRepository.findByUserId(USER_ID)).thenReturn(Optional.of(entry));
            Match match = readyMatch(42L, USER_ID, 1350, OPPONENT_ID, 1280, NOW.minusSeconds(5));
            match.setStatus(MatchStatus.CANCELLED);
            when(matchRepository.findByPlayerAndModeCreatedSince(USER_ID, MatchMode.SOLO_RANKED, entry.getJoinedAt()))
                    .thenReturn(List.of(match));

            assertThat(service.getStatus(USER_ID)).isEqualTo(QueueStatusResponse.notInQueue());
        }

        @Test
        void expiredEntry() {
            when(queueRepository.findByUserId(USER_ID)).thenReturn(Optional.of(
                    withStatus(1L, USER_ID, 1350, NOW.minusSeconds(200), QueueStatus.EXPIRED)));

            QueueStatusResponse status = service.getStatus(USER_ID);

            assertThat(status.inQueue()).isFalse();
            assertThat(status.status()).isEqualTo(QueueStatus.EXPIRED);
        }

        @Test
        void cancelledEntryIsNotInQueue() {
            when(queueRepository.findByUserId(USER_ID)).thenReturn(Optional.of(
                    withStatus(1L, USER_ID, 1350, NOW.minusSeconds(20), QueueStatus.CANCELLED)));

            assertThat(service.getStatus(USER_ID)).isEqualTo(QueueStatusResponse.notInQueue());
        }

        @Test
        void noEntryIsNotInQueue() {
            when(queueRepository.findByUserId(USER_ID)).thenReturn(Optional.empty());

            QueueStatusResponse status = service.getStatus(USER_ID);

            assertThat(status.inQueue()).isFalse();
            assertThat(status.status()).isNull();
        }
    }

    @Nested
    class Active {

        @Test
        void returnsInProgressMatchWithOpponentAndServerEndTime() {
            Match match = inProgressMatch(42L, USER_ID, 1350, OPPONENT_ID, 1280, NOW.minusSeconds(450));
            when(matchRepository.findActiveMatchOf(USER_ID)).thenReturn(Optional.of(match));
            when(privateRoomRepository.findActiveRoomOf(USER_ID)).thenReturn(Optional.empty());
            when(playerDirectory.findPlayer(OPPONENT_ID))
                    .thenReturn(Optional.of(new PlayerSnapshot(OPPONENT_ID, "Coder B", 1280)));

            ActiveSessionResponse active = service.getActive(USER_ID);

            assertThat(active.room()).isNull();
            assertThat(active.serverTime()).isEqualTo(NOW);
            assertThat(active.match().id()).isEqualTo(42L);
            assertThat(active.match().mode()).isEqualTo(MatchMode.SOLO_RANKED);
            assertThat(active.match().isRanked()).isTrue();
            assertThat(active.match().status()).isEqualTo(MatchStatus.IN_PROGRESS);
            assertThat(active.match().opponent()).isEqualTo(new OpponentView(OPPONENT_ID, "Coder B", 1280));
            assertThat(active.match().problemId()).isEqualTo(5L);
            assertThat(active.match().startedAt()).isEqualTo(NOW.minusSeconds(450));
            assertThat(active.match().serverEndTime()).isEqualTo(NOW.minusSeconds(450).plusSeconds(1800));
        }

        @Test
        void readyMatchHidesProblemAndFallsBackToEloSnapshotForUnknownOpponent() {
            Match match = readyMatch(42L, OPPONENT_ID, 1280, USER_ID, 1350, NOW.minusSeconds(3));
            when(matchRepository.findActiveMatchOf(USER_ID)).thenReturn(Optional.of(match));
            when(privateRoomRepository.findActiveRoomOf(USER_ID)).thenReturn(Optional.empty());
            when(playerDirectory.findPlayer(OPPONENT_ID)).thenReturn(Optional.empty());

            ActiveSessionResponse active = service.getActive(USER_ID);

            assertThat(active.match().status()).isEqualTo(MatchStatus.READY);
            assertThat(active.match().problemId()).isNull();
            assertThat(active.match().readyDeadlineAt()).isEqualTo(NOW.plusSeconds(12));
            assertThat(active.match().serverEndTime()).isNull();
            assertThat(active.match().opponent()).isEqualTo(new OpponentView(OPPONENT_ID, null, 1280));
        }

        @Test
        void returnsWaitingRoomForHost() {
            when(matchRepository.findActiveMatchOf(USER_ID)).thenReturn(Optional.empty());
            when(privateRoomRepository.findActiveRoomOf(USER_ID))
                    .thenReturn(Optional.of(new PrivateRoom("A3B7K9", USER_ID, NOW)));

            ActiveSessionResponse active = service.getActive(USER_ID);

            assertThat(active.match()).isNull();
            assertThat(active.room().roomCode()).isEqualTo("A3B7K9");
            assertThat(active.room().role()).isEqualTo("HOST");
            assertThat(active.room().status()).isEqualTo(PrivateRoomStatus.WAITING);
            assertThat(active.room().mode()).isEqualTo("SOLO");
            assertThat(active.room().matchId()).isNull();
        }

        @Test
        void reportsTheStoredModeOfATurnBasedRoom() {
            when(matchRepository.findActiveMatchOf(USER_ID)).thenReturn(Optional.empty());
            when(privateRoomRepository.findActiveRoomOf(USER_ID)).thenReturn(Optional.of(
                    PrivateRoom.open("A3B7K9", USER_ID, RoomMode.TURN_BASED, 60, false, NOW)));

            assertThat(service.getActive(USER_ID).room().mode()).isEqualTo("TURN_BASED");
        }

        @Test
        void inProgressRoomPointsToItsMatchForGuest() {
            PrivateRoom room = new PrivateRoom("A3B7K9", OPPONENT_ID, NOW.minusSeconds(300));
            room.setId(7L);
            room.setGuestId(USER_ID);
            room.setStatus(PrivateRoomStatus.IN_PROGRESS);
            Match match = inProgressMatch(50L, OPPONENT_ID, 1280, USER_ID, 1350, NOW.minusSeconds(60));
            when(matchRepository.findActiveMatchOf(USER_ID)).thenReturn(Optional.of(match));
            when(playerDirectory.findPlayer(OPPONENT_ID))
                    .thenReturn(Optional.of(new PlayerSnapshot(OPPONENT_ID, "Coder B", 1280)));
            when(privateRoomRepository.findActiveRoomOf(USER_ID)).thenReturn(Optional.of(room));
            when(matchRepository.findFirstByPrivateRoomIdAndStatusInOrderByCreatedAtDesc(7L, MatchStatus.ACTIVE))
                    .thenReturn(Optional.of(match));

            ActiveSessionResponse active = service.getActive(USER_ID);

            assertThat(active.room().role()).isEqualTo("GUEST");
            assertThat(active.room().matchId()).isEqualTo(50L);
            assertThat(active.match().id()).isEqualTo(50L);
        }

        @Test
        void nothingActiveReturnsNulls() {
            when(matchRepository.findActiveMatchOf(USER_ID)).thenReturn(Optional.empty());
            when(privateRoomRepository.findActiveRoomOf(USER_ID)).thenReturn(Optional.empty());

            ActiveSessionResponse active = service.getActive(USER_ID);

            assertThat(active.match()).isNull();
            assertThat(active.room()).isNull();
            assertThat(active.serverTime()).isEqualTo(NOW);
        }
    }
}
