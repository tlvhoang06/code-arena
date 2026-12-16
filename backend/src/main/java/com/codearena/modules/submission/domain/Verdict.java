package com.codearena.modules.submission.domain;

/** Judging result, matching {@code chk_submissions_verdict}. */
public enum Verdict {
    ACCEPTED,
    WRONG_ANSWER,
    TIME_LIMIT_EXCEEDED,
    MEMORY_LIMIT_EXCEEDED,
    COMPILATION_ERROR,
    RUNTIME_ERROR,
    OUTPUT_LIMIT_EXCEEDED,
    SYSTEM_ERROR
}
