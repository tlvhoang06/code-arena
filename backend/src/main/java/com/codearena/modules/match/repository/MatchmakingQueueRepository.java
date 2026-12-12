package com.codearena.modules.match.repository;

import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface MatchmakingQueueRepository extends JpaRepository<MatchmakingQueueEntry, Long> {

    Optional<MatchmakingQueueEntry> findByUserId(Long userId);

    /**
     * Row lock ({@code SELECT ... FOR UPDATE}) on the user's own entry. Used by join/leave so they
     * wait for a matching sweep that currently holds the row, then see its committed status.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select q from MatchmakingQueueEntry q where q.userId = :userId")
    Optional<MatchmakingQueueEntry> findByUserIdForUpdate(@Param("userId") Long userId);

    /**
     * Locks every SEARCHING entry not already locked by another transaction, oldest first (FIFO).
     * {@code SKIP LOCKED} means two concurrent sweeps work on disjoint sets of rows, so one entry
     * can never be paired by both of them, and a sweep never waits (no deadlock).
     */
    @Query(
            value = "SELECT * FROM matchmaking_queue WHERE status = 'SEARCHING' "
                    + "ORDER BY joined_at ASC, id ASC FOR UPDATE SKIP LOCKED",
            nativeQuery = true
    )
    List<MatchmakingQueueEntry> lockSearchingEntries();

    /**
     * Locks only the SEARCHING entries whose 3-minute window is over ({@code expires_at <= now}).
     * Used by the expiry step, which runs in its own transaction so a failing pairing step can never
     * block expirations. {@code SKIP LOCKED}: a row currently held by a pairing sweep is left for the
     * next tick.
     */
    @Query(
            value = "SELECT * FROM matchmaking_queue WHERE status = 'SEARCHING' AND expires_at <= :now "
                    + "ORDER BY joined_at ASC, id ASC FOR UPDATE SKIP LOCKED",
            nativeQuery = true
    )
    List<MatchmakingQueueEntry> lockExpiredSearchingEntries(@Param("now") Instant now);

    /**
     * Cleanup of finished entries (MATCHED/CANCELLED/EXPIRED) once their initial 3-minute window is over.
     */
    @Modifying
    @Query("delete from MatchmakingQueueEntry q "
            + "where q.status <> com.codearena.modules.match.entity.QueueStatus.SEARCHING and q.expiresAt < :now")
    int deleteFinishedEntriesExpiredBefore(@Param("now") Instant now);
}
