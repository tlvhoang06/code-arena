package com.codearena.modules.match.engine;

import com.codearena.common.api.ApiException;
import jakarta.persistence.LockTimeoutException;
import jakarta.persistence.PessimisticLockException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.RecoverableDataAccessException;
import org.springframework.dao.TransientDataAccessException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.CannotCreateTransactionException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionOperations;
import org.springframework.transaction.support.TransactionTemplate;

import java.sql.SQLException;
import java.sql.SQLRecoverableException;
import java.sql.SQLTransientException;
import java.util.Set;
import java.util.function.Supplier;

/**
 * Retries the transaction that finishes a match (and applies its ELO) when it fails for a <b>temporary</b>
 * database reason (Task #20, NFR-06): deadlock, serialization failure, lock timeout, lost or unavailable
 * connection. At most {@value #MAX_RETRIES} retries (so 4 attempts), with a short growing pause
 * (50 ms, 100 ms, 200 ms).
 *
 * <p><b>Never retried:</b> business errors ({@link ApiException}: {@code 400 "Match already completed"},
 * 404, 409...), constraint violations (a second attempt would fail the same way), and anything else
 * unexpected. They are rethrown at once.
 *
 * <p><b>Why around the transaction, in a new one.</b> After a deadlock the database has already aborted the
 * transaction: nothing inside it can be retried, the whole unit (lock the match → decide → ELO → commit)
 * must start again. Each attempt therefore runs in its own new transaction ({@code REQUIRES_NEW}); the
 * {@code @Transactional} methods of {@link MatchFinalizer} join it, and a failed attempt is completely rolled
 * back before the next one. Running in a new transaction also keeps the finish correct when the caller is an
 * after-commit callback of another transaction (the submission module's verdict callback). Callers must not
 * hold the {@code matches} row lock themselves (none do: controller, scheduler, verdict callback).
 */
@Component
public class TransientFailureRetry {

    /** Retries after the first attempt, for temporary failures only. */
    public static final int MAX_RETRIES = 3;

    static final long INITIAL_BACKOFF_MS = 50;

    /** PostgreSQL / H2 SQLSTATEs of temporary failures; class {@code 08} (connection) is matched by prefix. */
    private static final Set<String> TRANSIENT_SQL_STATES = Set.of(
            "40001", // serialization_failure (PostgreSQL), deadlock (H2)
            "40P01", // deadlock_detected (PostgreSQL)
            "55P03", // lock_not_available (PostgreSQL)
            "HYT00"  // lock / query timeout (H2)
    );

    private static final Logger log = LoggerFactory.getLogger(TransientFailureRetry.class);

    private final TransactionOperations transactions;
    private final Sleeper sleeper;

    @Autowired
    public TransientFailureRetry(PlatformTransactionManager transactionManager) {
        this(newTransactionPerAttempt(transactionManager), Thread::sleep);
    }

    TransientFailureRetry(TransactionOperations transactions, Sleeper sleeper) {
        this.transactions = transactions;
        this.sleeper = sleeper;
    }

    private static TransactionOperations newTransactionPerAttempt(PlatformTransactionManager transactionManager) {
        TransactionTemplate template = new TransactionTemplate(transactionManager);
        template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return template;
    }

    /**
     * Runs {@code action} in a new transaction, retrying it on temporary failures.
     *
     * @param operation short description for the logs, e.g. {@code "settle match 42"}
     * @return what {@code action} returned on the attempt that committed
     * @throws RuntimeException the first non-temporary failure, or the last temporary one once the retries
     *         are used up
     */
    public <T> T execute(String operation, Supplier<T> action) {
        for (int attempt = 1; ; attempt++) {
            try {
                return transactions.execute(status -> action.get());
            } catch (RuntimeException ex) {
                if (!isTransient(ex)) {
                    throw ex;
                }
                if (attempt > MAX_RETRIES) {
                    log.error("{} failed after {} attempts; giving up", operation, attempt, ex);
                    throw ex;
                }
                long pause = INITIAL_BACKOFF_MS << (attempt - 1);
                log.warn("{} failed on attempt {} with a temporary database error ({}); retrying in {} ms",
                        operation, attempt, ex.getClass().getSimpleName(), pause);
                pause(pause, ex);
            }
        }
    }

    /**
     * Whether {@code failure} is a temporary database failure worth retrying. Business errors and constraint
     * violations are never temporary, even when caused by a database error.
     */
    static boolean isTransient(Throwable failure) {
        if (failure instanceof ApiException || failure instanceof DataIntegrityViolationException) {
            return false;
        }
        for (Throwable cause = failure; cause != null; cause = cause.getCause()) {
            if (cause instanceof ApiException || cause instanceof DataIntegrityViolationException) {
                return false;
            }
            if (cause instanceof TransientDataAccessException
                    || cause instanceof RecoverableDataAccessException
                    || cause instanceof CannotCreateTransactionException
                    || cause instanceof SQLTransientException
                    || cause instanceof SQLRecoverableException
                    || cause instanceof PessimisticLockException
                    || cause instanceof LockTimeoutException) {
                return true;
            }
            if (cause instanceof SQLException sql && isTransientSqlState(sql.getSQLState())) {
                return true;
            }
            if (cause.getCause() == cause) {
                break;
            }
        }
        return false;
    }

    private static boolean isTransientSqlState(String sqlState) {
        return sqlState != null && (TRANSIENT_SQL_STATES.contains(sqlState) || sqlState.startsWith("08"));
    }

    private void pause(long millis, RuntimeException failure) {
        try {
            sleeper.sleep(millis);
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            failure.addSuppressed(interrupted);
            throw failure;
        }
    }

    /** {@link Thread#sleep(long)}, replaceable in tests. */
    @FunctionalInterface
    interface Sleeper {
        void sleep(long millis) throws InterruptedException;
    }
}
