package com.codearena.modules.problem.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

/**
 * Batch test case upload payload for {@code POST /api/problems/{id}/testcases}.
 */
public record AddTestCasesRequest(
        @NotEmpty(message = "testCases must not be empty")
        List<@Valid TestCaseInput> testCases
) {
}
