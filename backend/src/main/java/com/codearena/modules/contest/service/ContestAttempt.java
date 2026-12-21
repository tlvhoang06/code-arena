package com.codearena.modules.contest.service;

import java.time.Instant;

/** One judged submission of a participant, as far as scoring cares. */
record ContestAttempt(long problemId, String verdict, Instant submittedAt) {
}
