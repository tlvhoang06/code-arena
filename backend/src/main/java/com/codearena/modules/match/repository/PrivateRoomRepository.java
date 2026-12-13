package com.codearena.modules.match.repository;

import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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
}
