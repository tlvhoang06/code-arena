package com.codearena.modules.user.dto;

import java.time.Instant;

/**
 * Summary of a finished match from the perspective of the viewed profile owner.
 */
public record RecentMatchSummary(
        Long matchId,
        String mode,
        Long opponentId,
        String opponentDisplayName,
        String outcome,
        String result,
        Integer eloDelta,
        Instant endedAt
) {
}
