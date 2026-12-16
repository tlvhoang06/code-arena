package com.codearena.modules.submission.domain;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface SubmissionRepository extends JpaRepository<Submission, Long> {

    /** Atomically takes a queued submission; returns 0 if someone else already took it. */
    @Transactional
    @Modifying(clearAutomatically = true)
    @Query("update Submission s set s.status = com.codearena.modules.submission.domain.SubmissionStatus.RUNNING "
            + "where s.id = :id and s.status = com.codearena.modules.submission.domain.SubmissionStatus.QUEUED")
    int claim(@Param("id") Long id);

    /** Puts submissions interrupted by a restart back into the queue. */
    @Transactional
    @Modifying(clearAutomatically = true)
    @Query("update Submission s set s.status = com.codearena.modules.submission.domain.SubmissionStatus.QUEUED "
            + "where s.status = com.codearena.modules.submission.domain.SubmissionStatus.RUNNING")
    int requeueInterrupted();

    @Query("select s.id from Submission s "
            + "where s.status = com.codearena.modules.submission.domain.SubmissionStatus.QUEUED order by s.id")
    List<Long> findQueuedIds();

    /** The history of one user; the {@code Pageable} decides the order. */
    @Query(value = "select new com.codearena.modules.submission.domain.SubmissionSummary("
            + "s.id, s.problemId, s.language, s.status, s.verdict, s.executionTimeMs, s.memoryUsedKb, "
            + "s.matchId, s.contestId, s.submittedAt) from Submission s where s.userId = :userId",
            countQuery = "select count(s) from Submission s where s.userId = :userId")
    Page<SubmissionSummary> findHistory(@Param("userId") long userId, Pageable pageable);
}
