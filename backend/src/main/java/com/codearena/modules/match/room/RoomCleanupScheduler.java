package com.codearena.modules.match.room;

import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

/**
 * Closes Private Rooms left idle for 15 minutes (api-contract 7.3, {@code ROOM_EXPIRED}) and purges the room-code
 * guess limiter. Runs every 30 seconds by default ({@code app.room.sweep-interval-ms}, {@code fixedDelay}: never
 * overlaps itself), so a room is closed at most ~30s after its deadline.
 *
 * <p><b>Restart-safe.</b> The deadline is recomputed from {@code private_rooms.last_activity_at} in the DB, never
 * kept in a {@code ScheduledFuture}. One query lists the candidates without locks; each room is then closed in
 * its own transaction ({@link PrivateRoomService#expireIfIdle}), which re-checks it under the row lock, so a
 * failing room never blocks the others and a room that just saw activity is left open.
 *
 * <p>Disable with {@code app.room.scheduler.enabled=false}.
 */
@Component
@ConditionalOnProperty(prefix = "app.room.scheduler", name = "enabled", havingValue = "true", matchIfMissing = true)
public class RoomCleanupScheduler {

    private static final Logger log = LoggerFactory.getLogger(RoomCleanupScheduler.class);

    private final PrivateRoomRepository roomRepository;
    private final PrivateRoomService roomService;
    private final RoomCodeGuessLimiter guessLimiter;
    private final Clock clock;

    @Autowired
    public RoomCleanupScheduler(
            PrivateRoomRepository roomRepository,
            PrivateRoomService roomService,
            RoomCodeGuessLimiter guessLimiter
    ) {
        this(roomRepository, roomService, guessLimiter, Clock.systemUTC());
    }

    RoomCleanupScheduler(
            PrivateRoomRepository roomRepository,
            PrivateRoomService roomService,
            RoomCodeGuessLimiter guessLimiter,
            Clock clock
    ) {
        this.roomRepository = roomRepository;
        this.roomService = roomService;
        this.guessLimiter = guessLimiter;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${app.room.sweep-interval-ms:30000}")
    public void sweep() {
        expireIdleRooms();
        guessLimiter.purgeExpired();
    }

    /** @return number of rooms closed by this sweep */
    int expireIdleRooms() {
        Instant cutoff = clock.instant().minus(RoomTimingRules.IDLE_TIMEOUT);
        List<Long> candidates = roomRepository.findIdleRoomIds(PrivateRoomStatus.OPEN, cutoff);
        int closed = 0;
        for (Long roomId : candidates) {
            try {
                if (roomService.expireIfIdle(roomId)) {
                    closed++;
                }
            } catch (RuntimeException ex) {
                log.warn("Failed to expire idle private room {}", roomId, ex);
            }
        }
        if (closed > 0) {
            log.info("Closed {} idle private room(s)", closed);
        }
        return closed;
    }
}
