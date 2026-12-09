package com.codearena.modules.match.queue.port;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;

/**
 * Read-only access to player data owned by the user module. The match module depends on this port
 * instead of the user module's entity/repository (modular monolith boundary).
 */
public interface PlayerDirectory {

    Optional<PlayerSnapshot> findPlayer(long userId);

    Map<Long, PlayerSnapshot> findPlayers(Collection<Long> userIds);
}
