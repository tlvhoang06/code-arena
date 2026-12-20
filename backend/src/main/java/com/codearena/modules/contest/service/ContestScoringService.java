package com.codearena.modules.contest.service;

import com.codearena.modules.contest.domain.Contest;
import com.codearena.modules.contest.domain.ContestParticipant;
import com.codearena.modules.contest.domain.ContestParticipantRepository;
import com.codearena.modules.contest.domain.ContestProblem;
import com.codearena.modules.contest.domain.ContestProblemRepository;
import com.codearena.modules.contest.domain.ContestRepository;
import com.codearena.modules.contest.domain.ContestScore;
import com.codearena.modules.contest.leaderboard.ContestLeaderboardPort;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/** Keeps {@code contest_participants} in step with the judged submissions and tells the leaderboard. */
@Service
class ContestScoringService {

    private static final Logger log = LoggerFactory.getLogger(ContestScoringService.class);

    private final ContestRepository contests;
    private final ContestProblemRepository contestProblems;
    private final ContestParticipantRepository participants;
    private final ContestAttemptQuery attempts;
    private final ContestLeaderboardPort leaderboard;

    ContestScoringService(ContestRepository contests, ContestProblemRepository contestProblems,
                          ContestParticipantRepository participants, ContestAttemptQuery attempts,
                          ContestLeaderboardPort leaderboard) {
        this.contests = contests;
        this.contestProblems = contestProblems;
        this.participants = participants;
        this.attempts = attempts;
        this.leaderboard = leaderboard;
    }

    /**
     * Recomputes the score of one participant from scratch. The participant row is locked first, so two
     * verdicts of the same user arriving together are applied one after the other, each seeing the other.
     */
    @Transactional
    public void recalculate(long contestId, long userId) {
        Optional<Contest> contest = contests.findById(contestId);
        Optional<ContestParticipant> locked = participants.findForUpdate(contestId, userId);
        if (contest.isEmpty() || locked.isEmpty()) {
            log.warn("Not scoring user {} in contest {}: contest or registration is missing", userId, contestId);
            return;
        }
        ContestParticipant participant = locked.get();
        Map<Long, Integer> maxPoints = contestProblems.findByContestIdOrderByOrderIndexAscLabelAsc(contestId)
                .stream()
                .collect(Collectors.toMap(ContestProblem::getProblemId, ContestProblem::getMaxPoints));
        List<ContestAttempt> judged = attempts.findJudged(contestId, userId,
                contest.get().getStartTime(), contest.get().getEndTime());
        ContestScore score = ContestScoreCalculator.calculate(contest.get().getStartTime(), maxPoints, judged);

        // Read before the update: the leaderboard needs the rank the participant had (null on a first score).
        Integer previousRank = participant.hasNoScore()
                ? null
                : leaderboard.findParticipantRank(contestId, userId).orElse(null);
        if (!participant.applyScore(score)) {
            return;
        }
        participants.saveAndFlush(participant);
        leaderboard.publishScoreUpdate(contestId, userId, previousRank);
    }
}
