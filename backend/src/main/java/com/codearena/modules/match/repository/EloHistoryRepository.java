package com.codearena.modules.match.repository;

import com.codearena.modules.match.entity.EloHistory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EloHistoryRepository extends JpaRepository<EloHistory, Long> {

    /** Second idempotency layer of the ELO settlement: has any row of this match been written already? */
    boolean existsByMatchId(Long matchId);

    /** {@code GET /api/users/me/elo-history}; the caller supplies the whitelisted sort. */
    Page<EloHistory> findByUserId(Long userId, Pageable pageable);
}
