package com.codearena.modules.match.repository;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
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

    /**
     * Problem ids of the {@code limit} most recent <b>started</b> matches ({@code started_at IS NOT NULL})
     * of a player, on either side, in any mode, newest first ({@code created_at DESC, id DESC}). An entry
     * is {@code null} when such a match has no problem. Used by Adaptive Problem Selection (Task #18).
     *
     * <p>Each branch of the {@code UNION ALL} reads one of {@code idx_matches_player_a_created} /
     * {@code idx_matches_player_b_created} in index order and stops after {@code limit} rows, so the cost
     * does not grow with the player's whole history.
     */
    @Query(value = "SELECT r.problem_id FROM ("
            + " (SELECT m.id, m.problem_id, m.created_at FROM matches m"
            + "  WHERE m.player_a_id = :userId AND m.started_at IS NOT NULL"
            + "  ORDER BY m.created_at DESC, m.id DESC LIMIT :limit)"
            + " UNION ALL"
            + " (SELECT m.id, m.problem_id, m.created_at FROM matches m"
            + "  WHERE m.player_b_id = :userId AND m.started_at IS NOT NULL"
            + "  ORDER BY m.created_at DESC, m.id DESC LIMIT :limit)"
            + ") r ORDER BY r.created_at DESC, r.id DESC LIMIT :limit",
            nativeQuery = true)
    List<Long> findProblemIdsOfRecentStartedMatches(@Param("userId") long userId, @Param("limit") int limit);

    Optional<Match> findFirstByPrivateRoomIdAndStatusInOrderByCreatedAtDesc(
            Long privateRoomId,
            Collection<MatchStatus> statuses
    );

    /**
     * Row lock ({@code SELECT ... FOR UPDATE}) on one match. Every lifecycle change (ready, start, cancel,
     * finish) takes it first and re-checks the status afterwards, so two concurrent events (AC + time
     * expiry + disconnect) are serialized and only the first one can complete the match.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Match m where m.id = :id")
    Optional<Match> findByIdForUpdate(@Param("id") Long id);

    /** Ids of READY matches whose 15s Ready Check is over (deadline stored in DB, so restart-safe). */
    @Query("select m.id from Match m "
            + "where m.status = com.codearena.modules.match.entity.MatchStatus.READY and m.readyDeadlineAt <= :now "
            + "order by m.readyDeadlineAt asc, m.id asc")
    List<Long> findExpiredReadyCheckIds(@Param("now") Instant now);

    /** Matches in a status, oldest first ({@code idx_matches_status}). */
    List<Match> findByStatusOrderByIdAsc(MatchStatus status);

    default Optional<Match> findActiveMatchOf(Long userId) {
        return findByPlayerAndStatusIn(userId, MatchStatus.ACTIVE).stream().findFirst();
    }
}
