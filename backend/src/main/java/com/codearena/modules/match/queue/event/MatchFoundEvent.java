package com.codearena.modules.match.queue.event;

import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.queue.port.PlayerSnapshot;

import java.time.Instant;

/**
 * Published inside the pairing transaction; delivered to STOMP only after commit.
 */
public record MatchFoundEvent(
        Long matchId,
        MatchMode mode,
        MatchStatus status,
        PlayerSnapshot playerA,
        PlayerSnapshot playerB,
        Instant readyDeadlineAt
) {
}
