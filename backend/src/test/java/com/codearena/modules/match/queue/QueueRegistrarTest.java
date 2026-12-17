package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.UnauthenticatedPlayerException;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.List;
import java.util.Optional;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static com.codearena.modules.match.queue.QueueTestData.readyMatch;
import static com.codearena.modules.match.queue.QueueTestData.searching;
import static com.codearena.modules.match.queue.QueueTestData.withStatus;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class QueueRegistrarTest {

    private static final long USER_ID = 1L;

    @Mock
    private MatchmakingQueueRepository queueRepository;
    @Mock
    private MatchRepository matchRepository;
    @Mock
    private PrivateRoomRepository privateRoomRepository;
    @Mock
    private PlayerDirectory playerDirectory;

    @InjectMocks
    private QueueRegistrar registrar;

    private void lockedPlayer() {
        when(playerDirectory.lockPlayer(USER_ID)).thenReturn(Optional.of(new PlayerSnapshot(USER_ID, "Coder A", 1200)));
    }

    private void noActiveMatchOrRoom() {
        when(matchRepository.findActiveMatchOf(USER_ID)).thenReturn(Optional.empty());
        when(privateRoomRepository.findActiveRoomOf(USER_ID)).thenReturn(Optional.empty());
    }

    @Test
    void createsSearchingEntryWithEloSnapshotAndThreeMinuteExpiry() {
        noActiveMatchOrRoom();
        when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.empty());
        when(playerDirectory.lockPlayer(USER_ID)).thenReturn(Optional.of(new PlayerSnapshot(USER_ID, "Coder A", 1350)));
        when(queueRepository.saveAndFlush(any(MatchmakingQueueEntry.class))).thenAnswer(invocation -> {
            MatchmakingQueueEntry saved = invocation.getArgument(0);
            saved.setId(1L);
            return saved;
        });

        MatchmakingQueueEntry entry = registrar.register(USER_ID, NOW);

        assertThat(entry.getId()).isEqualTo(1L);
        assertThat(entry.getUserId()).isEqualTo(USER_ID);
        assertThat(entry.getEloRating()).isEqualTo(1350);
        assertThat(entry.getCurrentTolerance()).isEqualTo(100);
        assertThat(entry.getStatus()).isEqualTo(QueueStatus.SEARCHING);
        assertThat(entry.getJoinedAt()).isEqualTo(NOW);
        assertThat(entry.getExpiresAt()).isEqualTo(NOW.plusSeconds(180));
    }

    @Test
    void reusesPreviousFinishedEntryOfTheSameUser() {
        noActiveMatchOrRoom();
        MatchmakingQueueEntry old = withStatus(9L, USER_ID, 1200, NOW.minusSeconds(600), QueueStatus.MATCHED);
        when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(old));
        when(playerDirectory.lockPlayer(USER_ID)).thenReturn(Optional.of(new PlayerSnapshot(USER_ID, "Coder A", 1216)));
        when(queueRepository.saveAndFlush(old)).thenReturn(old);

        MatchmakingQueueEntry entry = registrar.register(USER_ID, NOW);

        assertThat(entry).isSameAs(old);
        assertThat(entry.getId()).isEqualTo(9L);
        assertThat(entry.getStatus()).isEqualTo(QueueStatus.SEARCHING);
        assertThat(entry.getEloRating()).isEqualTo(1216);
        assertThat(entry.getJoinedAt()).isEqualTo(NOW);
    }

    @Test
    void reusesSearchingEntryThatIsAlreadyPastItsExpiry() {
        noActiveMatchOrRoom();
        MatchmakingQueueEntry stale = searching(9L, USER_ID, 1200, NOW.minusSeconds(181));
        when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(stale));
        when(playerDirectory.lockPlayer(USER_ID)).thenReturn(Optional.of(new PlayerSnapshot(USER_ID, "Coder A", 1200)));
        when(queueRepository.saveAndFlush(stale)).thenReturn(stale);

        assertThat(registrar.register(USER_ID, NOW).getJoinedAt()).isEqualTo(NOW);
    }

    @Test
    void rejectsWith409WhenAlreadySearching() {
        lockedPlayer();
        noActiveMatchOrRoom();
        when(queueRepository.findByUserIdForUpdate(USER_ID))
                .thenReturn(Optional.of(searching(9L, USER_ID, 1200, NOW.minusSeconds(10))));

        assertThatThrownBy(() -> registrar.register(USER_ID, NOW))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage(QueueRegistrar.ALREADY_QUEUED_MESSAGE);
        verify(queueRepository, never()).saveAndFlush(any());
    }

    @Test
    void rejectsWith409WhenUserHasActiveMatch() {
        lockedPlayer();
        when(matchRepository.findActiveMatchOf(USER_ID))
                .thenReturn(Optional.of(readyMatch(42L, USER_ID, 1200, 2L, 1250, NOW)));

        assertThatThrownBy(() -> registrar.register(USER_ID, NOW))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("User already has an active match");
        verify(queueRepository, never()).saveAndFlush(any());
    }

    @Test
    void locksTheUserRowThenTheQueueRowBeforeCheckingForAnActiveMatch() {
        lockedPlayer();
        noActiveMatchOrRoom();
        when(queueRepository.findByUserIdForUpdate(USER_ID))
                .thenReturn(Optional.of(searching(9L, USER_ID, 1200, NOW.minusSeconds(10))));

        assertThatThrownBy(() -> registrar.register(USER_ID, NOW)).isInstanceOf(MatchConflictException.class);

        // users → matchmaking_queue: the same order as room create/join, which lock the user row too.
        InOrder inOrder = inOrder(playerDirectory, queueRepository, matchRepository, privateRoomRepository);
        inOrder.verify(playerDirectory).lockPlayer(USER_ID);
        inOrder.verify(queueRepository).findByUserIdForUpdate(USER_ID);
        inOrder.verify(matchRepository).findActiveMatchOf(USER_ID);
        inOrder.verify(privateRoomRepository).findActiveRoomOf(USER_ID);
    }

    @Test
    void rejoinRightAfterASweepPairedTheRowDoesNotResetItToSearching() {
        lockedPlayer();
        // The sweep paired the user at the 3-minute boundary: once the row lock is granted the row is
        // MATCHED and the READY match is committed, so the join must be rejected and the row kept.
        MatchmakingQueueEntry pairedBySweep =
                withStatus(9L, USER_ID, 1200, NOW.minusSeconds(180), QueueStatus.MATCHED);
        when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(pairedBySweep));
        when(matchRepository.findActiveMatchOf(USER_ID))
                .thenReturn(Optional.of(readyMatch(42L, USER_ID, 1200, 2L, 1250, NOW)));

        assertThatThrownBy(() -> registrar.register(USER_ID, NOW))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage(QueueRegistrar.ACTIVE_MATCH_MESSAGE);
        assertThat(pairedBySweep.getStatus()).isEqualTo(QueueStatus.MATCHED);
        verify(queueRepository, never()).saveAndFlush(any());
    }

    @Test
    void rejectsWith409WhenUserIsInActivePrivateRoom() {
        lockedPlayer();
        when(matchRepository.findActiveMatchOf(USER_ID)).thenReturn(Optional.empty());
        when(privateRoomRepository.findActiveRoomOf(USER_ID))
                .thenReturn(Optional.of(new PrivateRoom("A3B7K9", USER_ID, NOW)));

        assertThatThrownBy(() -> registrar.register(USER_ID, NOW))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage(QueueRegistrar.ACTIVE_ROOM_MESSAGE);
        verify(queueRepository, never()).saveAndFlush(any());
    }

    @Test
    void concurrentFirstJoinHittingUniqueConstraintBecomes409() {
        noActiveMatchOrRoom();
        when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.empty());
        when(playerDirectory.lockPlayer(USER_ID)).thenReturn(Optional.of(new PlayerSnapshot(USER_ID, "Coder A", 1200)));
        when(queueRepository.saveAndFlush(any(MatchmakingQueueEntry.class)))
                .thenThrow(new DataIntegrityViolationException("uq user_id"));

        assertThatThrownBy(() -> registrar.register(USER_ID, NOW))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage(QueueRegistrar.ALREADY_QUEUED_MESSAGE);
    }

    @Nested
    class FindPairedMatchId {

        @Test
        void returnsActiveMatchOfAnEntryPairedByAnotherSweep() {
            MatchmakingQueueEntry paired = withStatus(9L, USER_ID, 1200, NOW, QueueStatus.MATCHED);
            when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(paired));
            when(matchRepository.findByPlayerAndModeCreatedSince(USER_ID, MatchMode.SOLO_RANKED, NOW))
                    .thenReturn(List.of(readyMatch(42L, 2L, 1250, USER_ID, 1200, NOW.plusMillis(300))));

            assertThat(registrar.findPairedMatchId(USER_ID)).contains(42L);
        }

        @Test
        void takesTheRowLockSoAnInFlightSweepIsWaitedFor() {
            when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.empty());

            registrar.findPairedMatchId(USER_ID);

            verify(queueRepository).findByUserIdForUpdate(USER_ID);
            verify(queueRepository, never()).findByUserId(any());
        }

        @Test
        void emptyWhileStillSearching() {
            when(queueRepository.findByUserIdForUpdate(USER_ID))
                    .thenReturn(Optional.of(searching(9L, USER_ID, 1200, NOW)));

            assertThat(registrar.findPairedMatchId(USER_ID)).isEmpty();
            verifyNoInteractions(matchRepository);
        }

        @Test
        void emptyWhenTheMatchIsNoLongerActive() {
            MatchmakingQueueEntry paired = withStatus(9L, USER_ID, 1200, NOW, QueueStatus.MATCHED);
            when(queueRepository.findByUserIdForUpdate(USER_ID)).thenReturn(Optional.of(paired));
            Match cancelled = readyMatch(42L, 2L, 1250, USER_ID, 1200, NOW.plusMillis(300));
            cancelled.setStatus(MatchStatus.CANCELLED);
            when(matchRepository.findByPlayerAndModeCreatedSince(USER_ID, MatchMode.SOLO_RANKED, NOW))
                    .thenReturn(List.of(cancelled));

            assertThat(registrar.findPairedMatchId(USER_ID)).isEmpty();
        }
    }

    @Test
    void unknownUserIsUnauthenticated() {
        when(playerDirectory.lockPlayer(USER_ID)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> registrar.register(USER_ID, NOW))
                .isInstanceOf(UnauthenticatedPlayerException.class);
        verifyNoInteractions(queueRepository, matchRepository, privateRoomRepository);
    }
}
