package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord.JudgeState;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Order and state of one match submission (GĐ-02): the winner is decided by {@code submitted_at}, not by which
 * verdict arrives first, and the lower id breaks a tie on the same instant.
 */
class MatchSubmissionRecordTest {

    private static final Instant T = Instant.parse("2026-11-30T05:30:00Z");

    private static MatchSubmissionRecord submission(long id, Instant submittedAt) {
        return new MatchSubmissionRecord(id, 42L, 1L, submittedAt, JudgeState.COMPLETED, true, submittedAt);
    }

    private static MatchSubmissionRecord inState(JudgeState state, boolean accepted) {
        return new MatchSubmissionRecord(100L, 42L, 1L, T, state, accepted, null);
    }

    @Test
    void anEarlierSubmissionComesFirstWhateverItsId() {
        MatchSubmissionRecord early = submission(20L, T);
        MatchSubmissionRecord late = submission(10L, T.plusMillis(1));

        assertThat(early.submittedBefore(late)).isTrue();
        assertThat(late.submittedBefore(early)).isFalse();
    }

    @Test
    void theSameInstantIsBrokenByTheLowerId() {
        MatchSubmissionRecord first = submission(10L, T);
        MatchSubmissionRecord second = submission(11L, T);

        assertThat(first.submittedBefore(second)).isTrue();
        assertThat(second.submittedBefore(first)).isFalse();
    }

    @Test
    void aSubmissionIsNotBeforeItself() {
        MatchSubmissionRecord only = submission(10L, T);

        assertThat(only.submittedBefore(only)).isFalse();
    }

    @ParameterizedTest
    @EnumSource(value = JudgeState.class, names = {"QUEUED", "RUNNING"})
    void queuedAndRunningArePendingAndNeverAccepted(JudgeState state) {
        MatchSubmissionRecord pending = inState(state, true);

        assertThat(pending.isPending()).isTrue();
        assertThat(pending.isAccepted()).isFalse();
    }

    @Test
    void onlyACompletedAcceptedVerdictCountsAsAccepted() {
        assertThat(inState(JudgeState.COMPLETED, true).isAccepted()).isTrue();
        assertThat(inState(JudgeState.COMPLETED, false).isAccepted()).isFalse();
        // A judge failure is neither a win nor a loss (4.7b), even if a flag says otherwise.
        assertThat(inState(JudgeState.SYSTEM_ERROR, true).isAccepted()).isFalse();
        assertThat(inState(JudgeState.SYSTEM_ERROR, true).isPending()).isFalse();
    }
}
