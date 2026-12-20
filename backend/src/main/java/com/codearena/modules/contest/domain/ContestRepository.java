package com.codearena.modules.contest.domain;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;

public interface ContestRepository extends JpaRepository<Contest, Long> {

    boolean existsBySlug(String slug);

    boolean existsBySlugAndIdNot(String slug, Long id);

    Page<Contest> findAll(Pageable pageable);

    /** Not started yet at {@code now}. */
    @Query("select c from Contest c where c.startTime > :now")
    Page<Contest> findUpcoming(@Param("now") Instant now, Pageable pageable);

    /** Running at {@code now}: {@code start_time <= now < end_time}. */
    @Query("select c from Contest c where c.startTime <= :now and c.endTime > :now")
    Page<Contest> findActive(@Param("now") Instant now, Pageable pageable);

    /** Over at {@code now}. */
    @Query("select c from Contest c where c.endTime <= :now")
    Page<Contest> findClosed(@Param("now") Instant now, Pageable pageable);

    /** Contests whose {@code status} column is behind the clock. */
    @Query("select c.id from Contest c where "
            + "(c.status = com.codearena.modules.contest.domain.ContestStatus.UPCOMING and c.startTime <= :now) "
            + "or (c.status = com.codearena.modules.contest.domain.ContestStatus.ACTIVE and c.endTime <= :now) "
            + "order by c.id")
    List<Long> findIdsBehindClock(@Param("now") Instant now);

    /**
     * Moves the status forward only if it still is {@code from}, so two sweeps (or two instances) can never
     * announce the same change twice.
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update Contest c set c.status = :to where c.id = :id and c.status = :from")
    int advanceStatus(@Param("id") long id, @Param("from") ContestStatus from, @Param("to") ContestStatus to);
}
