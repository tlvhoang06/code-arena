package com.codearena.modules.match.repository;

import com.codearena.modules.match.entity.PrivateRoomKick;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PrivateRoomKickRepository extends JpaRepository<PrivateRoomKick, PrivateRoomKick.Key> {

    /** Whether the user was kicked from the room (primary-key lookup). */
    boolean existsByRoomIdAndUserId(Long roomId, Long userId);
}
