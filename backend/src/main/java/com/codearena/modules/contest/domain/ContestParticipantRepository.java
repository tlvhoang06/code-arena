package com.codearena.modules.contest.domain;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ContestParticipantRepository extends JpaRepository<ContestParticipant, Long> {

    boolean existsByContestIdAndUserId(Long contestId, Long userId);

    long countByContestId(Long contestId);

    /** Locks the row so two verdicts of the same user are scored one after the other. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from ContestParticipant p where p.contestId = :contestId and p.userId = :userId")
    Optional<ContestParticipant> findForUpdate(@Param("contestId") long contestId, @Param("userId") long userId);
}
