package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.adapter.JdbcMatchSubmissionLedger;
import com.codearena.modules.match.engine.port.EloSettlementPort;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord;
import com.codearena.modules.match.engine.port.MatchSubmissionRecord.JudgeState;
import com.codearena.modules.match.engine.port.TurnBasedPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.queue.adapter.JdbcPlayerDirectory;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import com.codearena.modules.match.selector.AdaptiveProblemSelector;
import com.codearena.modules.match.selector.adapter.JdbcProblemCatalog;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import static com.codearena.modules.match.engine.EngineTestData.clockAt;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/**
 * Runs the match lifecycle against the real {@code V2__init_core_schema.sql} + seed data (Flyway on H2 in
 * PostgreSQL mode, Hibernate {@code ddl-auto=validate}): the row lock query, the Ready Check expiry query,
 * the {@code submissions} adapter, and full READY → IN_PROGRESS → FINISHED/CANCELLED flows whose rows must
 * satisfy every CHECK constraint of V2.
 */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:match_engine_persistence;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({JdbcPlayerDirectory.class, JdbcProblemCatalog.class, AdaptiveProblemSelector.class,
        JdbcMatchSubmissionLedger.class})
class MatchEnginePersistenceTest {

    private static final Instant CREATED = Instant.parse("2026-11-30T05:22:00Z");

    @Autowired
    private MatchRepository matchRepository;
    @Autowired
    private PrivateRoomRepository privateRoomRepository;
    @Autowired
    private JdbcPlayerDirectory playerDirectory;
    @Autowired
    private AdaptiveProblemSelector problemSelector;
    @Autowired
    private JdbcMatchSubmissionLedger ledger;
    @Autowired
    private ApplicationEventPublisher eventPublisher;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private EntityManager entityManager;

    @SuppressWarnings("unchecked")
    private final ObjectProvider<EloSettlementPort> noElo = mock(ObjectProvider.class);
    private MatchPresenceTracker presenceTracker;
    private long coderA;
    private long coderB;

    @BeforeEach
    void setUp() {
        presenceTracker = new MatchPresenceTracker(clockAt(CREATED));
        coderA = userId("coder_a");
        coderB = userId("coder_b");
    }

    private long userId(String username) {
        Long id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
        assertThat(id).isNotNull();
        return id;
    }

    private MatchFinalizer finalizerAt(Instant now) {
        return new MatchFinalizer(matchRepository, privateRoomRepository, ledger, presenceTracker, noElo,
                mock(TurnBasedPort.class), eventPublisher, clockAt(now));
    }

    private MatchLifecycleService lifecycleAt(Instant now) {
        return new MatchLifecycleService(matchRepository, playerDirectory, problemSelector, finalizerAt(now),
                presenceTracker, eventPublisher, clockAt(now));
    }

    private Match saveReadyMatch(Long problemId) {
        return matchRepository.saveAndFlush(Match.soloRankedReadyCheck(
                coderA, 1200, coderB, 1240, problemId, CREATED, CREATED.plusSeconds(15)));
    }

    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    private long insertSubmission(long matchId, long userId, Instant submittedAt, String status, String verdict,
                                  Instant judgedAt) {
        long problemId = matchRepository.findById(matchId).orElseThrow().getProblemId();
        jdbc.update("INSERT INTO submissions (user_id, problem_id, match_id, language, source_code, status, verdict, "
                        + "submitted_at, judged_at) VALUES (?, ?, ?, 'CPP17', 'int main(){}', ?, ?, ?, ?)",
                userId, problemId, matchId, status, verdict, utc(submittedAt), judgedAt == null ? null : utc(judgedAt));
        Long id = jdbc.queryForObject("SELECT MAX(id) FROM submissions", Long.class);
        assertThat(id).isNotNull();
        return id;
    }

    private static OffsetDateTime utc(Instant instant) {
        return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
    }

    @Test
    void fullLifecycleFromReadyCheckToAcceptedFirstPersistsAValidRow() {
        long matchId = saveReadyMatch(null).getId();
        Instant startedAt = CREATED.plusSeconds(6);

        lifecycleAt(CREATED.plusSeconds(3)).ready(matchId, coderA);
        lifecycleAt(startedAt).ready(matchId, coderB);
        flushAndClear();

        Map<String, Object> started = jdbc.queryForMap("SELECT * FROM matches WHERE id = ?", matchId);
        assertThat(started.get("status")).isEqualTo("IN_PROGRESS");
        assertThat(started.get("player_a_ready")).isEqualTo(true);
        assertThat(started.get("player_b_ready")).isEqualTo(true);
        assertThat(started.get("problem_id")).as("problem chosen at start").isNotNull();
        assertThat(started.get("started_at")).isNotNull();

        // GĐ-02: A submitted first and is judged last; B's later AC comes back first.
        long aSubmission = insertSubmission(matchId, coderA, startedAt.plusSeconds(100), "RUNNING", null, null);
        insertSubmission(matchId, coderB, startedAt.plusSeconds(105), "COMPLETED", "ACCEPTED",
                startedAt.plusSeconds(107));
        presenceTracker.heartbeat(matchId, coderA, startedAt.plusSeconds(107));
        presenceTracker.heartbeat(matchId, coderB, startedAt.plusSeconds(107));

        assertThat(finalizerAt(startedAt.plusSeconds(108)).settle(matchId)).isEqualTo(MatchDecision.waitForJudge());

        jdbc.update("UPDATE submissions SET status = 'COMPLETED', verdict = 'ACCEPTED', judged_at = ? WHERE id = ?",
                utc(startedAt.plusSeconds(110)), aSubmission);
        MatchDecision decision = finalizerAt(startedAt.plusSeconds(110)).settle(matchId);
        flushAndClear();

        assertThat(decision).isEqualTo(MatchDecision.finish(MatchOutcome.PLAYER_A_WIN, MatchFinishReason.ACCEPTED_FIRST));
        Map<String, Object> finished = jdbc.queryForMap("SELECT * FROM matches WHERE id = ?", matchId);
        assertThat(finished.get("status")).isEqualTo("FINISHED");
        assertThat(finished.get("outcome")).isEqualTo("PLAYER_A_WIN");
        assertThat(((Number) finished.get("winner_id")).longValue()).isEqualTo(coderA);
        assertThat(finished.get("ended_at")).isNotNull();
        assertThat(finished.get("elo_applied")).isEqualTo(false);

        // A second settlement (e.g. the scheduler racing the verdict callback) changes nothing.
        assertThat(finalizerAt(startedAt.plusSeconds(111)).settle(matchId)).isEqualTo(MatchDecision.keepPlaying());
    }

    @Test
    void lockQueryReturnsTheMatch() {
        long matchId = saveReadyMatch(5L).getId();
        flushAndClear();

        assertThat(matchRepository.findByIdForUpdate(matchId)).get()
                .extracting(Match::getStatus).isEqualTo(MatchStatus.READY);
        assertThat(matchRepository.findByIdForUpdate(-1L)).isEmpty();
    }

    @Test
    void expiredReadyChecksAreFoundAndCancelledIntoAValidRow() {
        long expired = saveReadyMatch(5L).getId();                         // deadline CREATED + 15s
        long fresh = matchRepository.saveAndFlush(Match.soloRankedReadyCheck(
                userId("pro_coder"), 1850, userId("setter_1"), 1600, 5L,
                CREATED.plusSeconds(10), CREATED.plusSeconds(25))).getId();
        Instant now = CREATED.plusSeconds(20);

        assertThat(matchRepository.findExpiredReadyCheckIds(now)).containsExactly(expired);
        assertThat(finalizerAt(now).cancelExpiredReadyCheck(expired)).isTrue();
        flushAndClear();

        Map<String, Object> row = jdbc.queryForMap("SELECT * FROM matches WHERE id = ?", expired);
        assertThat(row.get("status")).isEqualTo("CANCELLED");
        assertThat(row.get("outcome")).isEqualTo("CANCELLED");
        assertThat(row.get("winner_id")).isNull();
        assertThat(row.get("elo_applied")).isEqualTo(false);
        assertThat(matchRepository.findExpiredReadyCheckIds(now)).isEmpty();
        assertThat(matchRepository.findById(fresh).orElseThrow().getStatus()).isEqualTo(MatchStatus.READY);
    }

    @Test
    void runningMatchesAreListedForTheScheduler() {
        Match match = saveReadyMatch(5L);
        match.markReady(coderA);
        match.markReady(coderB);
        match.start(5L, CREATED.plusSeconds(5));
        matchRepository.saveAndFlush(match);
        saveReadyMatchForOthers();

        assertThat(matchRepository.findByStatusOrderByIdAsc(MatchStatus.IN_PROGRESS))
                .extracting(Match::getId).containsExactly(match.getId());
    }

    private void saveReadyMatchForOthers() {
        matchRepository.saveAndFlush(Match.soloRankedReadyCheck(
                userId("pro_coder"), 1850, userId("setter_1"), 1600, 5L, CREATED, CREATED.plusSeconds(15)));
    }

    @Test
    void ledgerReadsTheJudgingStateInSubmissionOrder() {
        Match match = saveReadyMatch(5L);
        match.markReady(coderA);
        match.markReady(coderB);
        match.start(5L, CREATED.plusSeconds(5));
        long matchId = matchRepository.saveAndFlush(match).getId();
        long late = insertSubmission(matchId, coderB, CREATED.plusSeconds(90), "QUEUED", null, null);
        long first = insertSubmission(matchId, coderA, CREATED.plusSeconds(60), "COMPLETED", "WRONG_ANSWER",
                CREATED.plusSeconds(62));
        long accepted = insertSubmission(matchId, coderB, CREATED.plusSeconds(70), "COMPLETED", "ACCEPTED",
                CREATED.plusSeconds(71));
        long error = insertSubmission(matchId, coderA, CREATED.plusSeconds(80), "SYSTEM_ERROR", "SYSTEM_ERROR",
                CREATED.plusSeconds(95));

        List<MatchSubmissionRecord> records = ledger.findByMatch(matchId);

        assertThat(records).extracting(MatchSubmissionRecord::id).containsExactly(first, accepted, error, late);
        assertThat(records.get(0)).isEqualTo(new MatchSubmissionRecord(first, matchId, coderA,
                CREATED.plusSeconds(60), JudgeState.COMPLETED, false, CREATED.plusSeconds(62)));
        assertThat(records.get(1).isAccepted()).isTrue();
        assertThat(records.get(2).state()).isEqualTo(JudgeState.SYSTEM_ERROR);
        assertThat(records.get(2).isAccepted()).isFalse();
        assertThat(records.get(3).isPending()).isTrue();
        assertThat(records.get(3).judgedAt()).isNull();

        assertThat(ledger.findByMatches(List.of(matchId, -1L))).containsOnlyKeys(matchId);
        assertThat(ledger.findByMatches(List.of(matchId)).get(matchId)).isEqualTo(records);
        assertThat(ledger.findByMatches(List.of())).isEmpty();
        assertThat(ledger.findByMatch(-1L)).isEmpty();
    }

    @Test
    void finishingAPrivateRoomMatchFinishesTheRoom() {
        PrivateRoom room = new PrivateRoom("A3B7K9", coderA, CREATED);
        room.setGuestId(coderB);
        room.setStatus(PrivateRoomStatus.IN_PROGRESS);
        long roomId = privateRoomRepository.saveAndFlush(room).getId();
        Match match = Match.soloRankedReadyCheck(coderA, 1200, coderB, 1240, 5L, CREATED, CREATED.plusSeconds(15));
        ReflectionTestUtils.setField(match, "privateRoomId", roomId);
        ReflectionTestUtils.setField(match, "ranked", false);
        match.markReady(coderA);
        match.markReady(coderB);
        match.start(5L, CREATED.plusSeconds(5));
        long matchId = matchRepository.saveAndFlush(match).getId();
        flushAndClear();

        finalizerAt(CREATED.plusSeconds(60)).finishByAdmin(matchId, MatchOutcome.FORFEIT_B, MatchFinishReason.FORFEIT);
        flushAndClear();

        assertThat(jdbc.queryForObject("SELECT status FROM private_rooms WHERE id = ?", String.class, roomId))
                .isEqualTo("FINISHED");
        Map<String, Object> row = jdbc.queryForMap("SELECT * FROM matches WHERE id = ?", matchId);
        assertThat(row.get("outcome")).isEqualTo("FORFEIT_B");
        assertThat(((Number) row.get("winner_id")).longValue()).isEqualTo(coderA);
    }
}
