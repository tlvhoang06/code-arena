package com.codearena.modules.match.queue.dto;

import com.codearena.modules.match.queue.port.PlayerSnapshot;

public record OpponentView(Long id, String displayName, Integer eloRating) {

    public static OpponentView of(PlayerSnapshot player) {
        return new OpponentView(player.id(), player.displayName(), player.eloRating());
    }
}
