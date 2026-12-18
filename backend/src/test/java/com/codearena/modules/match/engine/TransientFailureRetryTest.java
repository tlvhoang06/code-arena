package com.codearena.modules.match.engine;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.MatchExceptions;
import jakarta.persistence.LockTimeoutException;
import jakarta.persistence.PessimisticLockException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.dao.RecoverableDataAccessException;
import org.springframework.orm.jpa.JpaSystemException;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.TransactionSystemException;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionOperations;

import java.sql.SQLException;
import java.sql.SQLRecoverableException;
import java.sql.SQLTransientConnectionException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Retry policy of the match-finishing transaction (Task #20, NFR-06): at most 3 retries, temporary database
 * failures only, each attempt in its own transaction, never a business error such as TC-05's 400.
 */
class TransientFailureRetryTest {

    private final List<Long> pauses = new ArrayList<>();
    private final AtomicInteger transactionsOpened = new AtomicInteger();

    /** Counts one "transaction" per attempt, like the REQUIRES_NEW template does in production. */
    private final TransactionOperations countingTransactions = new TransactionOperations() {
        @Override
        public <T> T execute(TransactionCallback<T> action) {
            transactionsOpened.incrementAndGet();
            return action.doInTransaction(null);
        }
    };

    private final TransientFailureRetry retry = new TransientFailureRetry(countingTransactions, pauses::add);

    /** Action failing with the given errors, in order, then returning {@code "done"}. */
    private static Supplier<String> failingWith(AtomicInteger calls, RuntimeException... failures) {
        return () -> {
            int call = calls.getAndIncrement();
            if (call < failures.length) {
                throw failures[call];
            }
            return "done";
        };
    }

    @Test
    void successOnTheFirstAttemptRunsOnceWithoutPause() {
        AtomicInteger calls = new AtomicInteger();

        assertThat(retry.execute("settle match 42", failingWith(calls))).isEqualTo("done");

        assertThat(calls).hasValue(1);
        assertThat(transactionsOpened).hasValue(1);
        assertThat(pauses).isEmpty();
    }

    @Test
    void deadlockIsRetriedInANewTransactionWithAGrowingPause() {
        AtomicInteger calls = new AtomicInteger();

        String result = retry.execute("settle match 42", failingWith(calls,
                new CannotAcquireLockException("deadlock detected"),
                new PessimisticLockingFailureException("could not serialize access")));

        assertThat(result).isEqualTo("done");
        assertThat(calls).hasValue(3);
        assertThat(transactionsOpened).hasValue(3);
        assertThat(pauses).containsExactly(50L, 100L);
    }

    @Test
    void givesUpAfterThreeRetriesAndRethrowsTheLastFailure() {
        AtomicInteger calls = new AtomicInteger();
        RuntimeException last = new CannotAcquireLockException("deadlock #4");

        assertThatThrownBy(() -> retry.execute("settle match 42", failingWith(calls,
                new CannotAcquireLockException("deadlock #1"),
                new CannotAcquireLockException("deadlock #2"),
                new CannotAcquireLockException("deadlock #3"),
                last)))
                .isSameAs(last);

        assertThat(calls).hasValue(1 + TransientFailureRetry.MAX_RETRIES);
        assertThat(pauses).containsExactly(50L, 100L, 200L);
    }

    @Test
    void alreadyCompletedIsNeverRetried() {
        AtomicInteger calls = new AtomicInteger();
        ApiException tc05 = MatchExceptions.alreadyCompleted();

        assertThatThrownBy(() -> retry.execute("finish match 42", failingWith(calls, tc05))).isSameAs(tc05);

        assertThat(calls).hasValue(1);
        assertThat(pauses).isEmpty();
    }

    @Test
    void businessConflictIsNeverRetried() {
        AtomicInteger calls = new AtomicInteger();
        MatchConflictException conflict = new MatchConflictException("Match has not started yet");

        assertThatThrownBy(() -> retry.execute("finish match 42", failingWith(calls, conflict))).isSameAs(conflict);
        assertThat(calls).hasValue(1);
    }

    @Test
    void unexpectedErrorIsNeverRetried() {
        AtomicInteger calls = new AtomicInteger();
        IllegalStateException bug = new IllegalStateException("Player 2 not found");

        assertThatThrownBy(() -> retry.execute("settle match 42", failingWith(calls, bug))).isSameAs(bug);
        assertThat(calls).hasValue(1);
    }

    @Test
    void interruptedPauseStopsRetryingAndKeepsTheInterruptFlag() {
        TransientFailureRetry interrupted = new TransientFailureRetry(countingTransactions, millis -> {
            throw new InterruptedException("shutdown");
        });
        AtomicInteger calls = new AtomicInteger();
        RuntimeException deadlock = new CannotAcquireLockException("deadlock detected");

        try {
            assertThatThrownBy(() -> interrupted.execute("settle match 42", failingWith(calls, deadlock)))
                    .isSameAs(deadlock)
                    .satisfies(ex -> assertThat(ex.getSuppressed()).hasSize(1));
            assertThat(Thread.currentThread().isInterrupted()).isTrue();
            assertThat(calls).hasValue(1);
        } finally {
            Thread.interrupted();   // clear the flag for the next tests
        }
    }

    @Test
    void temporaryFailuresAreRecognised() {
        assertThat(TransientFailureRetry.isTransient(new CannotAcquireLockException("deadlock"))).isTrue();
        assertThat(TransientFailureRetry.isTransient(new QueryTimeoutException("timeout"))).isTrue();
        assertThat(TransientFailureRetry.isTransient(new RecoverableDataAccessException("connection reset")))
                .isTrue();
        assertThat(TransientFailureRetry.isTransient(new CannotCreateTransactionException("pool exhausted")))
                .isTrue();
        assertThat(TransientFailureRetry.isTransient(new PessimisticLockException("locked"))).isTrue();
        assertThat(TransientFailureRetry.isTransient(new LockTimeoutException("lock timeout"))).isTrue();
        assertThat(TransientFailureRetry.isTransient(new TransactionSystemException("commit failed",
                new SQLTransientConnectionException("connection closed")))).isTrue();
    }

    @ParameterizedTest
    @ValueSource(strings = {"40001", "40P01", "55P03", "HYT00", "08006", "08001"})
    void temporarySqlStatesAreRecognisedEvenWhenWrapped(String sqlState) {
        RuntimeException wrapped = new JpaSystemException(new RuntimeException("commit failed",
                new SQLException("database said no", sqlState)));

        assertThat(TransientFailureRetry.isTransient(wrapped)).isTrue();
    }

    @Test
    void permanentFailuresAreNotRetried() {
        assertThat(TransientFailureRetry.isTransient(MatchExceptions.alreadyCompleted())).isFalse();
        assertThat(TransientFailureRetry.isTransient(new DataIntegrityViolationException("uq_elo_history_user_match",
                new SQLException("duplicate key", "23505")))).isFalse();
        assertThat(TransientFailureRetry.isTransient(new JpaSystemException(new RuntimeException("x",
                new SQLException("syntax error", "42601"))))).isFalse();
        assertThat(TransientFailureRetry.isTransient(new JpaSystemException(new RuntimeException("no state",
                new SQLException("unknown"))))).isFalse();
        assertThat(TransientFailureRetry.isTransient(new IllegalArgumentException("bad outcome"))).isFalse();
        // A business error caused by a temporary failure is still a business error.
        assertThat(TransientFailureRetry.isTransient(new RuntimeException("wrapper",
                MatchExceptions.notFound()))).isFalse();
    }

    @Test
    void aLostConnectionThatCanBeRecoveredIsRetried() {
        assertThat(TransientFailureRetry.isTransient(new JpaSystemException(new RuntimeException("commit failed",
                new SQLRecoverableException("connection lost"))))).isTrue();
    }

    @Test
    void aConstraintViolationWrappedByTheCommitIsNeverRetried() {
        // UNIQUE (user_id, match_id) is the last idempotency guard (TC-05): retrying would only hit it again.
        RuntimeException commitFailure = new TransactionSystemException("commit failed");
        commitFailure.initCause(new DataIntegrityViolationException("uq_elo_history_user_match",
                new SQLException("duplicate key", "40001")));

        assertThat(TransientFailureRetry.isTransient(commitFailure)).isFalse();
    }

    @Test
    void aCauseChainThatPointsAtItselfStops() {
        RuntimeException loop = new RuntimeException("broken driver exception") {
            @Override
            public synchronized Throwable getCause() {
                return this;
            }
        };

        assertThat(TransientFailureRetry.isTransient(loop)).isFalse();
    }
}
