package com.codearena.modules.match.queue.adapter;

import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Temporary adapter over {@code users} (reads and row locks only, never writes) while the user module
 * (Task #7/#8) exposes no service yet. Runs on the connection of the current JPA transaction, so the lock of
 * {@link #lockPlayer} lasts until that transaction ends. Replace with a call to the user module's public service when it exists.
 */
@Component
public class JdbcPlayerDirectory implements PlayerDirectory {

    private static final RowMapper<PlayerSnapshot> ROW_MAPPER = (rs, rowNum) -> new PlayerSnapshot(
            rs.getLong("id"),
            rs.getString("display_name"),
            rs.getInt("elo_rating")
    );

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcPlayerDirectory(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Optional<PlayerSnapshot> findPlayer(long userId) {
        return jdbc.query(
                "SELECT id, display_name, elo_rating FROM users WHERE id = :id",
                Map.of("id", userId),
                ROW_MAPPER
        ).stream().findFirst();
    }

    @Override
    public Optional<PlayerSnapshot> lockPlayer(long userId) {
        return jdbc.query(
                "SELECT id, display_name, elo_rating FROM users WHERE id = :id FOR UPDATE",
                Map.of("id", userId),
                ROW_MAPPER
        ).stream().findFirst();
    }

    @Override
    public Map<Long, PlayerSnapshot> findPlayers(Collection<Long> userIds) {
        if (userIds.isEmpty()) {
            return Map.of();
        }
        return jdbc.query(
                "SELECT id, display_name, elo_rating FROM users WHERE id IN (:ids)",
                Map.of("ids", userIds),
                ROW_MAPPER
        ).stream().collect(Collectors.toMap(PlayerSnapshot::id, Function.identity()));
    }
}
