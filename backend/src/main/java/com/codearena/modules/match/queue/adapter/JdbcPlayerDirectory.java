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
 * Temporary read-only adapter over {@code users} while the user module (Task #7/#8) exposes no
 * service yet. Replace with a call to the user module's public service when it exists.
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
