package com.codearena.modules.problem;

import java.util.Collection;
import java.util.List;
import java.util.Set;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TestCaseRepository extends JpaRepository<TestCase, Long> {

    interface ProblemTestCaseCount {
        Long getProblemId();

        long getTotalCount();
    }

    List<TestCase> findByProblemIdAndSampleTrueOrderByOrderIndexAsc(Long problemId);

    long countByProblemId(Long problemId);

    @Query("select tc.orderIndex from TestCase tc where tc.problemId = :problemId and tc.orderIndex in :orderIndexes")
    Set<Integer> findExistingOrderIndexes(
            @Param("problemId") Long problemId,
            @Param("orderIndexes") Collection<Integer> orderIndexes
    );

    @Query("select coalesce(max(tc.orderIndex), 0) from TestCase tc where tc.problemId = :problemId")
    int findMaxOrderIndexByProblemId(@Param("problemId") Long problemId);

    @Query("select tc.problemId as problemId, count(tc.id) as totalCount "
            + "from TestCase tc where tc.problemId in :problemIds group by tc.problemId")
    List<ProblemTestCaseCount> countByProblemIds(@Param("problemIds") Collection<Long> problemIds);
}
