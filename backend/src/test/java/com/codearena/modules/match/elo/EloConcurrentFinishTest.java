package com.codearena.modules.match.elo;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.engine.MatchFinalizer;
import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.engine.TransientFailureRetry;
import com.codearena.modules.match.engine.dto.FinishResponse;
import com.codearena.modules.match.engine.port.EloSettlementPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.repository.MatchRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.IllegalTransactionStateException;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * TC-05 with real transactions and real row locks (full Spring context, Flyway V2 + seed on H2): two threads
 * finish the same ranked match at the same moment, e.g. an AC callback racing the end-of-time sweep. Exactly
 * one of them commits a result and the ELO; the other one waits for the {@code matches} row lock, then sees
 * FINISHED and gets {@code 400 "Match already completed"}. The players' ratings move once, and
 * {@code elo_history} holds exactly two rows.
 *
 * <p>H2 is not PostgreSQL, but its {@code SELECT ... FOR UPDATE} blocks the second transaction the same way.
 * The data is committed for real, so every test removes its own rows and restores the two players.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:elo_concurrent_finish;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;LOCK_TIMEOUT=10000",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate",
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false"
})
@ActiveProfiles("test")
class EloConcurrentFinishTest {

    private static final Instant STARTED = Instant.parse("2026-11-30T05:22:00Z");

    @Autowired
    private MatchFinalizer matchFinalizer;
    @Autowired
    private TransientFailureRetry retry;
    @Autowired
    private EloSettlementPort eloSettlement;
    @Autowired
    private MatchRepository matchRepository;
    @Autowired
    private TransactionTemplate transactionTemplate;
    @Autowired
    private JdbcTemplate jdbc;

    private long coderA;
    private long coderB;
    private Map<String, Object> coderABefore;
    private Map<String, Object> coderBBefore;
    private final List<Long> createdMatches = new ArrayList<>();

    @BeforeEach
    void setUp() {
        coderA = jdbc.queryForObject("SELECT id FROM users WHERE username = 'coder_a'", Long.class);
        coderB = jdbc.queryForObject("SELECT id FROM users WHERE username = 'coder_b'", Long.class);
        coderABefore = player(coderA);
        coderBBefore = player(coderB);
    }

    @AfterEach
    void restore() {
        for (long matchId : createdMatches) {
            jdbc.update("DELETE FROM elo_history WHERE match_id = ?", matchId);
            jdbc.update("DELETE FROM matches WHERE id = ?", matchId);
        }
        restorePlayer(coderA, coderABefore);
        restorePlayer(coderB, coderBBefore);
    }

    private Map<String, Object> player(long id) {
        return jdbc.queryForMap(
                "SELECT elo_rating, wins_count, losses_count, draws_count FROM users WHERE id = ?", id);
    }

    private void restorePlayer(long id, Map<String, Object> values) {
        jdbc.update("UPDATE users SET elo_rating = ?, wins_count = ?, losses_count = ?, draws_count = ? WHERE id = ?",
                values.get("elo_rating"), values.get("wins_count"), values.get("losses_count"),
                values.get("draws_count"), id);
    }

    private long committedRunningMatch() {
        Long matchId = transactionTemplate.execute(status -> {
            Match match = Match.soloRankedReadyCheck(coderA, 1200, coderB, 1240, 1L, STARTED.minusSeconds(10),
                    STARTED.plusSeconds(5));
            match.markReady(coderA);
            match.markReady(coderB);
            match.start(1L, STARTED);
            return matchRepository.save(match).getId();
        });
        createdMatches.add(matchId);
        return matchId;
    }

    /** What one thread got: the response, or the error. */
    private record Attempt(FinishResponse response, RuntimeException error) {
    }

    @RepeatedTest(3)
    void twoSimultaneousFinishesApplyTheEloExactlyOnce() throws Exception {
        long matchId = committedRunningMatch();
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Attempt> accepted = pool.submit(() -> finishAfter(start, matchId, MatchOutcome.PLAYER_A_WIN,
                    MatchFinishReason.ACCEPTED_FIRST));
            Future<Attempt> timeOver = pool.submit(() -> finishAfter(start, matchId, MatchOutcome.DRAW,
                    MatchFinishReason.TIME_EXPIRED));
            start.countDown();

            List<Attempt> attempts = List.of(accepted.get(30, TimeUnit.SECONDS), timeOver.get(30, TimeUnit.SECONDS));

            List<FinishResponse> winners = attempts.stream().map(Attempt::response).filter(r -> r != null).toList();
            List<RuntimeException> losers = attempts.stream().map(Attempt::error).filter(e -> e != null).toList();
            assertThat(winners).as("exactly one finish commits").hasSize(1);
            assertThat(losers).hasSize(1);
            assertThat(losers.get(0)).isInstanceOf(ApiException.class)
                    .hasMessage(MatchExceptions.ALREADY_COMPLETED);

            FinishResponse committed = winners.get(0);
            assertThat(committed.eloApplied()).isTrue();
            Map<String, Object> match = jdbc.queryForMap("SELECT * FROM matches WHERE id = ?", matchId);
            assertThat(match.get("outcome")).isEqualTo(committed.outcome().name());
            assertThat(match.get("elo_applied")).isEqualTo(true);
            assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM elo_history WHERE match_id = ?", Integer.class,
                    matchId)).isEqualTo(2);

            int ratingA = ((Number) player(coderA).get("elo_rating")).intValue();
            int ratingB = ((Number) player(coderB).get("elo_rating")).intValue();
            assertThat(ratingA).isEqualTo(1200 + committed.playerAEloDelta());
            assertThat(ratingB).isEqualTo(1240 + committed.playerBEloDelta());
            int gamesA = games(player(coderA)) - games(coderABefore);
            assertThat(gamesA).as("one result counted for player A").isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void eloSettlementRefusesToRunOutsideTheFinishTransaction() {
        long matchId = committedRunningMatch();
        Match match = matchRepository.findById(matchId).orElseThrow();

        // Propagation.MANDATORY: it can only join the finalizer's transaction, never start its own.
        assertThatThrownBy(() -> eloSettlement.settle(match)).isInstanceOf(IllegalTransactionStateException.class);
    }

    private Attempt finishAfter(CountDownLatch start, long matchId, MatchOutcome outcome, MatchFinishReason reason)
            throws InterruptedException {
        start.await();
        try {
            return new Attempt(retry.execute("finish match " + matchId,
                    () -> matchFinalizer.finishByAdmin(matchId, outcome, reason)), null);
        } catch (RuntimeException ex) {
            return new Attempt(null, ex);
        }
    }

    private static int games(Map<String, Object> row) {
        return ((Number) row.get("wins_count")).intValue() + ((Number) row.get("losses_count")).intValue()
                + ((Number) row.get("draws_count")).intValue();
    }
}
