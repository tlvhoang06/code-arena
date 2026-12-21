package com.codearena.modules.match.elo;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.elo.adapter.JdbcPlayerRatingStore;
import com.codearena.modules.match.elo.dto.EloHistoryItemResponse;
import com.codearena.modules.match.elo.port.PlayerRatingStore.GameResult;
import com.codearena.modules.match.elo.port.PlayerRatingStore.PlayerRatings;
import com.codearena.modules.match.engine.MatchFinalizer;
import com.codearena.modules.match.engine.MatchFinishReason;
import com.codearena.modules.match.engine.MatchPresenceTracker;
import com.codearena.modules.match.engine.adapter.JdbcMatchSubmissionLedger;
import com.codearena.modules.match.engine.dto.FinishResponse;
import com.codearena.modules.match.engine.port.EloSettlementPort;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.EloHistory;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.repository.EloHistoryRepository;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/**
 * ELO settlement against the real {@code V2__init_core_schema.sql} + seed data (Flyway on H2 in PostgreSQL
 * mode, Hibernate {@code ddl-auto=validate}): the {@code users} lock/update SQL, the {@code elo_history}
 * mapping and its {@code UNIQUE (user_id, match_id)}, and the whole finish → ELO flow of TC-04/TC-05 through
 * {@link MatchFinalizer}. Seed: {@code coder_a} 1200 (5W/3L/1D), {@code coder_b} 1240 (8W/5L/2D).
 */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:elo_settlement_persistence;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({JdbcPlayerRatingStore.class, JdbcMatchSubmissionLedger.class})
class EloSettlementPersistenceTest {

    private static final Instant STARTED = Instant.parse("2026-11-30T05:22:00Z");

    @Autowired
    private MatchRepository matchRepository;
    @Autowired
    private PrivateRoomRepository privateRoomRepository;
    @Autowired
    private EloHistoryRepository eloHistoryRepository;
    @Autowired
    private JdbcPlayerRatingStore ratingStore;
    @Autowired
    private JdbcMatchSubmissionLedger ledger;
    @Autowired
    private ApplicationEventPublisher eventPublisher;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private EntityManager entityManager;

    private MatchFinalizer finalizer;
    private long coderA;
    private long coderB;

    @BeforeEach
    @SuppressWarnings("unchecked")
    void setUp() {
        ObjectProvider<EloSettlementPort> elo = mock(ObjectProvider.class);
        when(elo.getIfAvailable()).thenReturn(new EloSettlementService(ratingStore, eloHistoryRepository));
        finalizer = new MatchFinalizer(matchRepository, privateRoomRepository, ledger, new MatchPresenceTracker(),
                elo, mock(TurnBasedPort.class), eventPublisher);
        coderA = userId("coder_a");
        coderB = userId("coder_b");
    }

    private long userId(String username) {
        Long id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
        assertThat(id).isNotNull();
        return id;
    }

    private Map<String, Object> user(long id) {
        return jdbc.queryForMap(
                "SELECT elo_rating, wins_count, losses_count, draws_count FROM users WHERE id = ?", id);
    }

    private static int intOf(Map<String, Object> row, String column) {
        return ((Number) row.get(column)).intValue();
    }

    private long saveRunningMatch(int eloA, int eloB) {
        Match match = Match.soloRankedReadyCheck(coderA, eloA, coderB, eloB, 1L, STARTED.minusSeconds(10),
                STARTED.plusSeconds(5));
        match.markReady(coderA);
        match.markReady(coderB);
        match.start(1L, STARTED);
        return matchRepository.saveAndFlush(match).getId();
    }

    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void rankedWinUpdatesUsersHistoryAndMatchInTheSameTransaction() {
        long matchId = saveRunningMatch(1200, 1240);
        Map<String, Object> aBefore = user(coderA);
        Map<String, Object> bBefore = user(coderB);

        // E_A = 1 / (1 + 10^(40/400)) ≈ 0.4427: 32 × 0.5573 = 17.83 → +18; B −18.
        FinishResponse response = finalizer.finishByAdmin(matchId, MatchOutcome.PLAYER_A_WIN,
                MatchFinishReason.ACCEPTED_FIRST);
        flushAndClear();

        assertThat(response.eloApplied()).isTrue();
        assertThat(response.playerAEloAfter()).isEqualTo(1218);
        assertThat(response.playerBEloAfter()).isEqualTo(1222);
        assertThat(response.playerAEloDelta()).isEqualTo(18);
        assertThat(response.playerBEloDelta()).isEqualTo(-18);

        Map<String, Object> aAfter = user(coderA);
        Map<String, Object> bAfter = user(coderB);
        assertThat(intOf(aAfter, "elo_rating")).isEqualTo(1218);
        assertThat(intOf(bAfter, "elo_rating")).isEqualTo(1222);
        assertThat(intOf(aAfter, "wins_count")).isEqualTo(intOf(aBefore, "wins_count") + 1);
        assertThat(intOf(aAfter, "losses_count")).isEqualTo(intOf(aBefore, "losses_count"));
        assertThat(intOf(bAfter, "losses_count")).isEqualTo(intOf(bBefore, "losses_count") + 1);
        assertThat(intOf(bAfter, "wins_count")).isEqualTo(intOf(bBefore, "wins_count"));
        assertThat(intOf(bAfter, "draws_count")).isEqualTo(intOf(bBefore, "draws_count"));

        Map<String, Object> match = jdbc.queryForMap("SELECT * FROM matches WHERE id = ?", matchId);
        assertThat(match.get("status")).isEqualTo("FINISHED");
        assertThat(match.get("elo_applied")).isEqualTo(true);
        assertThat(intOf(match, "player_a_elo_after")).isEqualTo(1218);
        assertThat(intOf(match, "player_b_elo_after")).isEqualTo(1222);

        List<Map<String, Object>> history = jdbc.queryForList(
                "SELECT user_id, elo_before, elo_after, elo_delta FROM elo_history WHERE match_id = ? ORDER BY user_id",
                matchId);
        assertThat(history).hasSize(2);
        assertThat(history).extracting(row -> ((Number) row.get("user_id")).longValue())
                .containsExactly(Math.min(coderA, coderB), Math.max(coderA, coderB));
        assertThat(history).extracting(row -> intOf(row, "elo_delta"))
                .containsExactlyInAnyOrder(18, -18);
    }

    @Test
    void secondFinishIs400AndChangesNothing() {
        long matchId = saveRunningMatch(1200, 1240);
        finalizer.finishByAdmin(matchId, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED);
        flushAndClear();
        Map<String, Object> aAfterFirst = user(coderA);

        assertThatThrownBy(() -> finalizer.finishByAdmin(matchId, MatchOutcome.PLAYER_B_WIN,
                MatchFinishReason.ACCEPTED_FIRST))
                .isInstanceOf(ApiException.class)
                .hasMessage(MatchExceptions.ALREADY_COMPLETED);
        flushAndClear();

        assertThat(user(coderA)).isEqualTo(aAfterFirst);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM elo_history WHERE match_id = ?", Integer.class, matchId))
                .isEqualTo(2);
        assertThat(jdbc.queryForObject("SELECT outcome FROM matches WHERE id = ?", String.class, matchId))
                .isEqualTo("DRAW");
    }

    @Test
    void drawIncrementsTheDrawCounterOfBoth() {
        long matchId = saveRunningMatch(1200, 1240);
        Map<String, Object> aBefore = user(coderA);
        Map<String, Object> bBefore = user(coderB);

        // 32 × (0.5 − 0.4427) = 1.83 → +2 for the lower rated player, −2 for the other.
        finalizer.finishByAdmin(matchId, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED);
        flushAndClear();

        assertThat(intOf(user(coderA), "elo_rating")).isEqualTo(1202);
        assertThat(intOf(user(coderB), "elo_rating")).isEqualTo(1238);
        assertThat(intOf(user(coderA), "draws_count")).isEqualTo(intOf(aBefore, "draws_count") + 1);
        assertThat(intOf(user(coderB), "draws_count")).isEqualTo(intOf(bBefore, "draws_count") + 1);
    }

    @Test
    void unrankedMatchLeavesUsersAndHistoryUntouched() {
        long matchId = saveRunningMatch(1200, 1240);
        Match match = matchRepository.findById(matchId).orElseThrow();
        ReflectionTestUtils.setField(match, "ranked", false);
        matchRepository.saveAndFlush(match);
        Map<String, Object> aBefore = user(coderA);

        FinishResponse response = finalizer.finishByAdmin(matchId, MatchOutcome.PLAYER_A_WIN,
                MatchFinishReason.ACCEPTED_FIRST);
        flushAndClear();

        assertThat(response.eloApplied()).isFalse();
        assertThat(response.playerAEloDelta()).isNull();
        assertThat(user(coderA)).isEqualTo(aBefore);
        assertThat(eloHistoryRepository.existsByMatchId(matchId)).isFalse();
        assertThat(jdbc.queryForObject("SELECT elo_applied FROM matches WHERE id = ?", Boolean.class, matchId))
                .isFalse();
    }

    @Test
    void existingHistoryOfTheMatchBlocksASecondSettlement() {
        long matchId = saveRunningMatch(1200, 1240);
        eloHistoryRepository.saveAndFlush(EloHistory.of(coderA, matchId, 1200, 1218, STARTED));

        assertThatThrownBy(() -> finalizer.finishByAdmin(matchId, MatchOutcome.PLAYER_A_WIN,
                MatchFinishReason.ACCEPTED_FIRST))
                .isInstanceOf(ApiException.class)
                .hasMessage(MatchExceptions.ALREADY_COMPLETED);
        assertThat(intOf(user(coderA), "elo_rating")).isEqualTo(1200);
    }

    @Test
    void uniqueUserMatchConstraintRejectsADuplicateRow() {
        long matchId = saveRunningMatch(1200, 1240);
        eloHistoryRepository.saveAndFlush(EloHistory.of(coderA, matchId, 1200, 1218, STARTED));

        assertThatThrownBy(() -> eloHistoryRepository.saveAndFlush(
                EloHistory.of(coderA, matchId, 1200, 1218, STARTED)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void ratingStoreLocksReadsAndUpdatesTheRealRows() {
        Map<String, Object> before = user(coderB);

        assertThat(ratingStore.lockRatings(coderA, coderB)).isEqualTo(new PlayerRatings(1200, 1240));
        ratingStore.applyResult(coderB, 1250, GameResult.WIN, STARTED);

        Map<String, Object> after = user(coderB);
        assertThat(intOf(after, "elo_rating")).isEqualTo(1250);
        assertThat(intOf(after, "wins_count")).isEqualTo(intOf(before, "wins_count") + 1);
        assertThatThrownBy(() -> ratingStore.lockRatings(coderA, -1L)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> ratingStore.applyResult(-1L, 1200, GameResult.DRAW, STARTED))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void historyEndpointQueryPagesAndSortsTheRealTable() {
        long first = saveRunningMatch(1200, 1240);
        finalizer.finishByAdmin(first, MatchOutcome.PLAYER_A_WIN, MatchFinishReason.ACCEPTED_FIRST);
        long second = saveRunningMatch(1218, 1222);
        finalizer.finishByAdmin(second, MatchOutcome.PLAYER_B_WIN, MatchFinishReason.ACCEPTED_FIRST);
        flushAndClear();
        EloHistoryService service = new EloHistoryService(eloHistoryRepository);

        var byDelta = service.historyOf(coderA, 0, 20, "eloDelta,asc");
        var firstPage = service.historyOf(coderA, 0, 1, null);

        assertThat(byDelta.totalElements()).isEqualTo(2);
        assertThat(byDelta.content()).extracting(EloHistoryItemResponse::matchId).containsExactly(second, first);
        assertThat(firstPage.totalPages()).isEqualTo(2);
        assertThat(firstPage.content()).hasSize(1);
        assertThat(service.historyOf(userId("pro_coder"), 0, 20, null).content()).isEmpty();
    }
}
