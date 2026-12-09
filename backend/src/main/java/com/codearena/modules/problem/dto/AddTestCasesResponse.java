package com.codearena.modules.problem.dto;

import java.util.List;

/**
 * Batch upload result returned by {@code POST /api/problems/{id}/testcases}.
 */
public record AddTestCasesResponse(
        Long problemId,
        int addedCount,
        List<AddedTestCaseResponse> testCases
) {
}
