package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.TestCase;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.Instant;

/**
 * Metadata of a newly created test case returned by {@code POST /api/problems/{id}/testcases}.
 */
public record AddedTestCaseResponse(
        Long id,
        int orderIndex,
        @JsonProperty("isSample")
        boolean isSample,
        int points,
        Instant createdAt
) {
    public static AddedTestCaseResponse from(TestCase testCase) {
        return new AddedTestCaseResponse(
                testCase.getId(),
                testCase.getOrderIndex(),
                testCase.isSample(),
                testCase.getPoints(),
                testCase.getCreatedAt()
        );
    }
}
