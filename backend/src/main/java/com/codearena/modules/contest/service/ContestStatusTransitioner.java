package com.codearena.modules.contest.service;

import com.codearena.modules.contest.domain.Contest;
import com.codearena.modules.contest.domain.ContestRepository;
import com.codearena.modules.contest.domain.ContestStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

/** Moves one contest's {@code status} column up to what the clock says, one step at a time. */
@Component
class ContestStatusTransitioner {

    private final ContestRepository contests;
    private final ApplicationEventPublisher events;

    ContestStatusTransitioner(ContestRepository contests, ApplicationEventPublisher events) {
        this.contests = contests;
        this.events = events;
    }

    /**
     * A contest found after its end while still UPCOMING (e.g. the server was down) goes through ACTIVE
     * first, so the only transitions ever announced are {@code UPCOMING → ACTIVE} and {@code ACTIVE → CLOSED}.
     *
     * @return how many steps were taken (0, 1 or 2)
     */
    @Transactional
    public int advance(long contestId, Instant now) {
        Contest contest = contests.findById(contestId).orElse(null);
        if (contest == null) {
            return 0;
        }
        ContestStatus target = contest.statusAt(now);
        ContestStatus current = contest.getStatus();
        int steps = 0;
        if (current == ContestStatus.UPCOMING && target != ContestStatus.UPCOMING) {
            if (!step(contest, ContestStatus.UPCOMING, ContestStatus.ACTIVE)) {
                return steps;
            }
            current = ContestStatus.ACTIVE;
            steps++;
        }
        if (current == ContestStatus.ACTIVE && target == ContestStatus.CLOSED
                && step(contest, ContestStatus.ACTIVE, ContestStatus.CLOSED)) {
            steps++;
        }
        return steps;
    }

    /** {@code false} if someone else moved it first; then they also announced it. */
    private boolean step(Contest contest, ContestStatus from, ContestStatus to) {
        if (contests.advanceStatus(contest.getId(), from, to) == 0) {
            return false;
        }
        events.publishEvent(new ContestStatusChangedEvent(
                contest.getId(), from, to, contest.getStartTime(), contest.getEndTime()));
        return true;
    }
}
