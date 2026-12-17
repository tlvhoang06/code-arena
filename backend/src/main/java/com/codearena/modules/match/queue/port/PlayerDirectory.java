package com.codearena.modules.match.queue.port;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;

/**
 * Access to player data owned by the user module. The match module depends on this port instead of the user
 * module's entity/repository (modular monolith boundary). It never writes player data.
 */
public interface PlayerDirectory {

    Optional<PlayerSnapshot> findPlayer(long userId);

    Map<Long, PlayerSnapshot> findPlayers(Collection<Long> userIds);

    /**
     * Reads the player and takes a row lock on it ({@code SELECT ... FOR UPDATE}) until the current transaction
     * ends. Serializes the operations that put one user into a queue/room ("occupy" operations: queue join,
     * room create, room join) so the user's "already busy?" check and the write that makes them busy cannot
     * interleave with another such operation of the same user (two tabs, double click).
     *
     * <p>Must run inside a transaction. Lock order: take it before any {@code matchmaking_queue} or
     * {@code private_rooms} row lock.
     */
    Optional<PlayerSnapshot> lockPlayer(long userId);
}
