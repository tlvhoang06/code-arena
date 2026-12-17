package com.codearena.modules.match.room;

import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.CannotAcquireLockException;

import java.util.List;

import static com.codearena.modules.match.room.RoomTestData.NOW;
import static com.codearena.modules.match.room.RoomTestData.clockAt;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RoomCleanupSchedulerTest {

    @Mock
    private PrivateRoomRepository roomRepository;
    @Mock
    private PrivateRoomService roomService;
    @Mock
    private RoomCodeGuessLimiter guessLimiter;

    private RoomCleanupScheduler scheduler;

    @BeforeEach
    void setUp() {
        scheduler = new RoomCleanupScheduler(roomRepository, roomService, guessLimiter, clockAt(NOW));
    }

    @Test
    void listsOpenRoomsIdleForFifteenMinutesAndClosesEachInItsOwnTransaction() {
        when(roomRepository.findIdleRoomIds(PrivateRoomStatus.OPEN, NOW.minusSeconds(15 * 60)))
                .thenReturn(List.of(7L, 8L, 9L));
        when(roomService.expireIfIdle(7L)).thenReturn(true);
        when(roomService.expireIfIdle(8L)).thenReturn(false);
        when(roomService.expireIfIdle(9L)).thenReturn(true);

        assertThat(scheduler.expireIdleRooms()).isEqualTo(2);
    }

    @Test
    void oneFailingRoomDoesNotStopTheOthers() {
        when(roomRepository.findIdleRoomIds(PrivateRoomStatus.OPEN, NOW.minusSeconds(15 * 60)))
                .thenReturn(List.of(7L, 8L));
        when(roomService.expireIfIdle(7L)).thenThrow(new CannotAcquireLockException("deadlock"));
        when(roomService.expireIfIdle(8L)).thenReturn(true);

        assertThat(scheduler.expireIdleRooms()).isEqualTo(1);
    }

    @Test
    void sweepAlsoPurgesTheGuessLimiter() {
        when(roomRepository.findIdleRoomIds(PrivateRoomStatus.OPEN, NOW.minusSeconds(15 * 60))).thenReturn(List.of());

        scheduler.sweep();

        verifyNoInteractions(roomService);
        verify(guessLimiter).purgeExpired();
    }
}
