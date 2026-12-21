package com.codearena.modules.contest.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

/** One problem of a contest, with its label (A, B, ...), position and points. */
@Entity
@Table(name = "contest_problems")
@IdClass(ContestProblemId.class)
public class ContestProblem {

    @Id
    @Column(name = "contest_id")
    private Long contestId;

    @Id
    @Column(name = "problem_id")
    private Long problemId;

    @Column(nullable = false, length = 10)
    private String label;

    @Column(name = "order_index", nullable = false)
    private int orderIndex;

    @Column(name = "max_points", nullable = false)
    private int maxPoints;

    protected ContestProblem() {
        // required by JPA
    }

    public ContestProblem(Long contestId, Long problemId, String label, int orderIndex, int maxPoints) {
        this.contestId = contestId;
        this.problemId = problemId;
        this.label = label;
        this.orderIndex = orderIndex;
        this.maxPoints = maxPoints;
    }

    public Long getContestId() {
        return contestId;
    }

    public Long getProblemId() {
        return problemId;
    }

    public String getLabel() {
        return label;
    }

    public int getOrderIndex() {
        return orderIndex;
    }

    public int getMaxPoints() {
        return maxPoints;
    }
}
