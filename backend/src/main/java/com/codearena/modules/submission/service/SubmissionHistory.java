package com.codearena.modules.submission.service;

import com.codearena.modules.submission.domain.SubmissionSummary;
import org.springframework.data.domain.Page;

import java.util.Map;

/** One page of a user's submissions plus the titles of the problems on it. */
public record SubmissionHistory(Page<SubmissionSummary> page, Map<Long, String> problemTitles) {
}
