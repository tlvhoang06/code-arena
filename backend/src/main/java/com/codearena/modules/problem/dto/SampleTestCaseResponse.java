package com.codearena.modules.problem.dto;

import com.codearena.modules.problem.TestCase;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Sample test case included in {@code GET /api/problems/{id}}.
 */
public record SampleTestCaseResponse(
        Long id,
        int orderIndex,
        String inputData,
        String expectedOutput,
        @JsonProperty("isSample")
        boolean isSample,
        int points
) {
    public static SampleTestCaseResponse from(TestCase testCase) {
        return new SampleTestCaseResponse(
                testCase.getId(),
                testCase.getOrderIndex(),
                testCase.getInputData(),
                testCase.getExpectedOutput(),
                testCase.isSample(),
                testCase.getPoints()
        );
    }
}
