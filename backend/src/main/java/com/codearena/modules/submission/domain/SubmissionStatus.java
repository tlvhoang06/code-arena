package com.codearena.modules.submission.domain;

/** Pipeline state, matching {@code chk_submissions_status}. */
public enum SubmissionStatus {
    QUEUED,
    RUNNING,
    COMPLETED,
    SYSTEM_ERROR
}
