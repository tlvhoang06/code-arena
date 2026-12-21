package com.codearena.modules.contest.domain;

import java.io.Serializable;
import java.util.Objects;

/** Primary key of {@code contest_problems}: {@code (contest_id, problem_id)}. */
public class ContestProblemId implements Serializable {

    private Long contestId;
    private Long problemId;

    protected ContestProblemId() {
        // required by JPA
    }

    public ContestProblemId(Long contestId, Long problemId) {
        this.contestId = contestId;
        this.problemId = problemId;
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof ContestProblemId that
                && Objects.equals(contestId, that.contestId)
                && Objects.equals(problemId, that.problemId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(contestId, problemId);
    }
}
