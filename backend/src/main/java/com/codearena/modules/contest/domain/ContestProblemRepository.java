package com.codearena.modules.contest.domain;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ContestProblemRepository extends JpaRepository<ContestProblem, ContestProblemId> {

    List<ContestProblem> findByContestIdOrderByOrderIndexAscLabelAsc(Long contestId);

    Optional<ContestProblem> findByContestIdAndProblemId(Long contestId, Long problemId);

    /**
     * Bulk delete, run at once: a derived delete would be flushed after the inserts of the new problem list
     * and break the primary key when a problem is kept.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("delete from ContestProblem cp where cp.contestId = :contestId")
    void deleteByContestId(@Param("contestId") Long contestId);
}
