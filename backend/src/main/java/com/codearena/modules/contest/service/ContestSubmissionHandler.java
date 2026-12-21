package com.codearena.modules.contest.service;

import com.codearena.common.api.ApiException;
import com.codearena.modules.contest.ContestSubmissionGateway;
import com.codearena.modules.contest.domain.Contest;
import com.codearena.modules.contest.domain.ContestParticipantRepository;
import com.codearena.modules.contest.domain.ContestProblemRepository;
import com.codearena.modules.contest.domain.ContestRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/** Implementation of {@link ContestSubmissionGateway}. */
@Component
class ContestSubmissionHandler implements ContestSubmissionGateway {

    private static final Logger log = LoggerFactory.getLogger(ContestSubmissionHandler.class);

    private final ContestRepository contests;
    private final ContestProblemRepository contestProblems;
    private final ContestParticipantRepository participants;
    private final ContestScoringService scoring;

    ContestSubmissionHandler(ContestRepository contests, ContestProblemRepository contestProblems,
                             ContestParticipantRepository participants, ContestScoringService scoring) {
        this.contests = contests;
        this.contestProblems = contestProblems;
        this.participants = participants;
        this.scoring = scoring;
    }

    @Override
    @Transactional(readOnly = true)
    public void requireSubmittable(long contestId, long userId, long problemId, Instant submittedAt) {
        Contest contest = contests.findById(contestId)
                .orElseThrow(() -> ApiException.notFound("Contest not found"));
        // By the times, not the status column, which may be up to a sweep behind (api-contract §6.1).
        switch (contest.statusAt(submittedAt)) {
            case UPCOMING -> throw ApiException.badRequest("Contest has not started yet");
            case CLOSED -> throw ApiException.badRequest("Contest is over");
            case ACTIVE -> { }
        }
        if (!participants.existsByContestIdAndUserId(contestId, userId)) {
            throw ApiException.forbidden("Not registered for this contest");
        }
        if (contestProblems.findByContestIdAndProblemId(contestId, problemId).isEmpty()) {
            throw ApiException.badRequest("Problem is not part of this contest");
        }
    }

    @Override
    public void onSubmissionJudged(long contestId, long userId) {
        try {
            scoring.recalculate(contestId, userId);
        } catch (RuntimeException ex) {
            // The verdict is already stored; the score is fixed by the next verdict of this user.
            log.error("Could not update the score of user {} in contest {}", userId, contestId, ex);
        }
    }
}
