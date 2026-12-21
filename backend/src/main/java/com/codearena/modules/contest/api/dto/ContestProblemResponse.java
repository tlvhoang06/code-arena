package com.codearena.modules.contest.api.dto;

/** A problem as shown in a contest's detail (api-contract §8.2). */
public record ContestProblemResponse(
        Long problemId,
        String label,
        int orderIndex,
        int maxPoints,
        String title
) {
}
