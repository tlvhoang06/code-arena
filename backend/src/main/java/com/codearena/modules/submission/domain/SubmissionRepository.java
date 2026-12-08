package com.codearena.modules.submission.domain;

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
}
