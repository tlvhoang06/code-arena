package com.codearena.modules.match.repository;

import com.codearena.modules.match.entity.MatchTurn;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MatchTurnRepository extends JpaRepository<MatchTurn, Long> {

    /**
     * Every turn of a match in play order. Served by the index of {@code uq_match_turns_number
     * (match_id, turn_number)}. Writers hold the row lock of the match, so turns are never written concurrently.
     */
    List<MatchTurn> findByMatchIdOrderByTurnNumberAsc(Long matchId);
}
