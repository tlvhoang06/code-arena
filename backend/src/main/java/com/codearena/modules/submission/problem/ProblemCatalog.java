package com.codearena.modules.submission.problem;

import java.util.List;
import java.util.Optional;

/**
 * Read-only view of problem data used by the submission module.
 * Replace the implementation with a call into the {@code problem} module once it exists.
 */
public interface ProblemCatalog {

    boolean isPublished(long problemId);

    /** Returns the problem regardless of status, so queued work survives a problem being hidden. */
    Optional<JudgeProblem> findProblem(long problemId);

    /** Test cases ordered by {@code order_index}. */
    List<JudgeTestCase> findTestCases(long problemId);
}
