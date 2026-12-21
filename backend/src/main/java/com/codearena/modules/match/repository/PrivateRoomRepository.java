package com.codearena.modules.match.repository;

import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PrivateRoomRepository extends JpaRepository<PrivateRoom, Long> {

    /** Rooms where the user is host or guest, in the given statuses, newest first. */
    @Query("select r from PrivateRoom r "
            + "where (r.hostId = :userId or r.guestId = :userId) and r.status in :statuses "
            + "order by r.createdAt desc, r.id desc")
    List<PrivateRoom> findByMemberAndStatusIn(
            @Param("userId") Long userId,
            @Param("statuses") Collection<PrivateRoomStatus> statuses
    );

    default Optional<PrivateRoom> findActiveRoomOf(Long userId) {
        return findByMemberAndStatusIn(userId, PrivateRoomStatus.ACTIVE).stream().findFirst();
    }

    /** Read-only lookup by code ({@code room_code} is UNIQUE, so it is indexed). */
    Optional<PrivateRoom> findByRoomCode(String roomCode);

    boolean existsByRoomCode(String roomCode);

    /**
     * Row lock ({@code SELECT ... FOR UPDATE}) on one room by code. Every lobby change (join, leave, kick,
     * ready, ranked consent, start) takes it first and re-checks the status afterwards, so two requests on the
     * same room (two guests joining, a kick racing a ready) are serialized.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from PrivateRoom r where r.roomCode = :roomCode")
    Optional<PrivateRoom> findByRoomCodeForUpdate(@Param("roomCode") String roomCode);

    /** Row lock on one room by id (the idle-room sweep re-checks the room under this lock). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from PrivateRoom r where r.id = :id")
    Optional<PrivateRoom> findByIdForUpdate(@Param("id") Long id);

    /**
     * Ids of open rooms (WAITING/READY) with no lobby action since {@code cutoff}, oldest activity first.
     * {@code last_activity_at} is stored in the DB, so the 15-minute expiry survives a restart.
     */
    @Query("select r.id from PrivateRoom r "
            + "where r.status in :statuses and r.lastActivityAt <= :cutoff "
            + "order by r.lastActivityAt asc, r.id asc")
    List<Long> findIdleRoomIds(
            @Param("statuses") Collection<PrivateRoomStatus> statuses,
            @Param("cutoff") Instant cutoff
    );
}
