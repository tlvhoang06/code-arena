package com.codearena.modules.submission.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;

/** Body of {@code POST /api/submissions}. Resource limits are never taken from the client. */
public record CreateSubmissionRequest(
        @NotNull @Positive Long problemId,
        @NotBlank @Pattern(regexp = "CPP17|JAVA17|PYTHON3", message = "must be CPP17, JAVA17 or PYTHON3")
        String language,
        @NotBlank String sourceCode,
        @Positive Long matchId,
        @Positive Long contestId
) {
}
