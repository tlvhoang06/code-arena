package com.codearena.modules.match.repository;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MatchRepository extends JpaRepository<Match, Long> {

    /** Matches of a player in the given statuses, newest first. */
    @Query("select m from Match m "
            + "where (m.playerAId = :userId or m.playerBId = :userId) and m.status in :statuses "
            + "order by m.createdAt desc, m.id desc")
    List<Match> findByPlayerAndStatusIn(
            @Param("userId") Long userId,
            @Param("statuses") Collection<MatchStatus> statuses
    );

    /**
     * Matches of a player in a mode created at/after a moment, newest first. Used to derive the
     * {@code matchId} of a MATCHED queue entry ({@code matchmaking_queue} has no {@code match_id}).
     */
    @Query("select m from Match m "
            + "where (m.playerAId = :userId or m.playerBId = :userId) and m.mode = :mode and m.createdAt >= :since "
            + "order by m.createdAt desc, m.id desc")
    List<Match> findByPlayerAndModeCreatedSince(
            @Param("userId") Long userId,
            @Param("mode") MatchMode mode,
            @Param("since") Instant since
    );

    Optional<Match> findFirstByPrivateRoomIdAndStatusInOrderByCreatedAtDesc(
            Long privateRoomId,
            Collection<MatchStatus> statuses
    );

    default Optional<Match> findActiveMatchOf(Long userId) {
        return findByPlayerAndStatusIn(userId, MatchStatus.ACTIVE).stream().findFirst();
    }
}
