package com.codearena.modules.match.engine;

import com.codearena.modules.match.engine.adapter.JdbcMatchSubmissionLedger;
import com.codearena.modules.match.engine.port.EloSettlementPort;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.RoomMode;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchTurnRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import com.codearena.modules.match.turnbased.TurnBasedEngine;
import com.codearena.modules.match.turnbased.TurnBasedRules;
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

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

import static com.codearena.modules.match.engine.EngineTestData.clockAt;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

/**
 * Turn-based matches (Task #27) against the real schema (V2 + V6 on H2 in PostgreSQL mode, Hibernate
 * {@code ddl-auto=validate}): the {@code match_turns} mapping, and whole matches driven through
 * {@link MatchFinalizer#settle} exactly like the scheduler and the verdict callback do, with submissions read
 * back by the real {@link JdbcMatchSubmissionLedger}. Every row written must pass the CHECK/UNIQUE constraints.
 */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:turn_based_persistence;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(JdbcMatchSubmissionLedger.class)
class TurnBasedFlowPersistenceTest {

    private static final Instant T0 = Instant.parse("2026-11-30T05:12:00Z");
    private static final long TURN_SECONDS = TurnBasedRules.TURN_DURATION.toSeconds();

    @Autowired
    private MatchRepository matchRepository;
    @Autowired
    private MatchTurnRepository turnRepository;
    @Autowired
    private PrivateRoomRepository roomRepository;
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
    private final MatchPresenceTracker presenceTracker = new MatchPresenceTracker(clockAt(T0));
    private TurnBasedEngine turnEngine;
    private long coderA;
    private long coderB;

    @BeforeEach
    void setUp() {
        turnEngine = new TurnBasedEngine(turnRepository, ledger, eventPublisher);
        coderA = userId("coder_a");
        coderB = userId("coder_b");
    }

    private long userId(String username) {
        Long id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
        assertThat(id).isNotNull();
        return id;
    }

    private MatchFinalizer finalizerAt(Instant now) {
        return new MatchFinalizer(matchRepository, roomRepository, ledger, presenceTracker, noElo, turnEngine,
                eventPublisher, clockAt(now));
    }

    /** IN_PROGRESS TURN_BASED match of an IN_PROGRESS TURN_BASED room, started at T0, with turn 1 open. */
    private Match startTurnBasedMatch() {
        PrivateRoom room = PrivateRoom.open("TB7K9Q", coderA, RoomMode.TURN_BASED,
                TurnBasedRules.MATCH_DURATION_MINUTES, false, T0);
        room.admitGuest(coderB, T0);
        room.setReady(coderA, true, T0);
        room.setReady(coderB, true, T0);
        room.startMatch(T0);
        room = roomRepository.saveAndFlush(room);
        Match match = matchRepository.saveAndFlush(Match.privateRoomStarted(MatchMode.TURN_BASED, room.getId(),
                coderA, 1200, coderB, 1240, false, TurnBasedRules.MATCH_DURATION_SECONDS, 1L, T0));
        turnEngine.openFirstTurn(match, T0);
        flushAndClear();
        return match;
    }

    private List<MatchTurn> turnsOf(long matchId) {
        return turnRepository.findByMatchIdOrderByTurnNumberAsc(matchId);
    }

    private MatchTurn activeTurn(long matchId) {
        List<MatchTurn> turns = turnsOf(matchId);
        MatchTurn last = turns.get(turns.size() - 1);
        assertThat(last.isActive()).isTrue();
        return last;
    }

    /** Both players keep sending heartbeats: no disconnect forfeit interferes with the turn rules. */
    private MatchDecision settleAt(long matchId, Instant now) {
        presenceTracker.heartbeat(matchId, coderA, now);
        presenceTracker.heartbeat(matchId, coderB, now);
        MatchDecision decision = finalizerAt(now).settle(matchId);
        flushAndClear();
        return decision;
    }

    private void submit(long matchId, long userId, Instant submittedAt, String status, String verdict,
                        Instant judgedAt) {
        jdbc.update("INSERT INTO submissions (user_id, problem_id, match_id, language, source_code, status, verdict, "
                        + "submitted_at, judged_at) VALUES (?, 1, ?, 'CPP17', 'int main(){}', ?, ?, ?, ?)",
                userId, matchId, status, verdict, utc(submittedAt), judgedAt == null ? null : utc(judgedAt));
    }

    private static OffsetDateTime utc(Instant instant) {
        return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
    }

    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void wrongAnswerThenSkipThenAcceptedPlaysAWholeMatch() {
        long matchId = startTurnBasedMatch().getId();
        MatchTurn turn1 = activeTurn(matchId);
        long first = turn1.getPlayerId();
        long second = first == coderA ? coderB : coderA;
        assertThat(turn1.getTurnNumber()).isEqualTo(1);
        assertThat(turn1.getDeadlineAt()).isEqualTo(T0.plusSeconds(TURN_SECONDS));

        // Turn 1: wrong answer → the turn passes when the verdict is in.
        submit(matchId, first, T0.plusSeconds(60), "COMPLETED", "WRONG_ANSWER", T0.plusSeconds(70));
        Instant verdict = T0.plusSeconds(75);
        assertThat(settleAt(matchId, verdict)).isEqualTo(MatchDecision.nextTurn());
        MatchTurn turn2 = activeTurn(matchId);
        assertThat(turn2.getTurnNumber()).isEqualTo(2);
        assertThat(turn2.getPlayerId()).isEqualTo(second);
        assertThat(turn2.getStartedAt()).isEqualTo(verdict);

        // Turn 2: runs out → SKIPPED at its stored deadline.
        Instant deadline2 = verdict.plusSeconds(TURN_SECONDS);
        assertThat(settleAt(matchId, deadline2.minusSeconds(1))).isEqualTo(MatchDecision.keepPlaying());
        assertThat(settleAt(matchId, deadline2)).isEqualTo(MatchDecision.nextTurn());
        MatchTurn turn3 = activeTurn(matchId);
        assertThat(turn3.getPlayerId()).isEqualTo(first);

        // The opponent cannot submit during turn 3.
        assertThatThrownBy(() -> turnEngine.requireTurnOf(matchRepository.findById(matchId).orElseThrow(), second,
                deadline2.plusSeconds(5)))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage("It is not your turn");

        // Turn 3: accepted → the first player wins.
        submit(matchId, first, deadline2.plusSeconds(30), "COMPLETED", "ACCEPTED", deadline2.plusSeconds(40));
        assertThat(settleAt(matchId, deadline2.plusSeconds(41)).isFinish()).isTrue();

        Match match = matchRepository.findById(matchId).orElseThrow();
        assertThat(match.getStatus()).isEqualTo(MatchStatus.FINISHED);
        assertThat(match.getWinnerId()).isEqualTo(first);
        assertThat(match.getOutcome()).isEqualTo(first == coderA ? MatchOutcome.PLAYER_A_WIN : MatchOutcome.PLAYER_B_WIN);
        assertThat(match.isEloApplied()).isFalse();
        assertThat(roomRepository.findById(match.getPrivateRoomId()).orElseThrow().getStatus())
                .isEqualTo(PrivateRoomStatus.FINISHED);
        assertThat(turnsOf(matchId)).extracting(MatchTurn::getStatus).containsExactly(
                MatchTurnStatus.SUBMITTED, MatchTurnStatus.SKIPPED, MatchTurnStatus.SUBMITTED);
        assertThat(turnsOf(matchId).get(1).getCompletedAt()).isEqualTo(deadline2);

        // A late event (scheduler, duplicate callback) changes nothing any more.
        assertThat(settleAt(matchId, deadline2.plusSeconds(60))).isEqualTo(MatchDecision.keepPlaying());
        assertThat(turnsOf(matchId)).hasSize(3);
    }

    @Test
    void bothPlayersSkippingIsADrawWithNoActiveTurnLeft() {
        long matchId = startTurnBasedMatch().getId();
        Instant deadline1 = T0.plusSeconds(TURN_SECONDS);

        assertThat(settleAt(matchId, deadline1)).isEqualTo(MatchDecision.nextTurn());
        Instant deadline2 = deadline1.plusSeconds(TURN_SECONDS);
        assertThat(settleAt(matchId, deadline2))
                .isEqualTo(MatchDecision.finish(MatchOutcome.DRAW, MatchFinishReason.BOTH_SKIPPED));

        Match match = matchRepository.findById(matchId).orElseThrow();
        assertThat(match.getStatus()).isEqualTo(MatchStatus.FINISHED);
        assertThat(match.getWinnerId()).isNull();
        assertThat(match.getEndedAt()).isEqualTo(deadline2);
        assertThat(turnsOf(matchId)).extracting(MatchTurn::getStatus)
                .containsExactly(MatchTurnStatus.SKIPPED, MatchTurnStatus.SKIPPED);
    }

    @Test
    void adminFinishClosesTheOpenTurn() {
        long matchId = startTurnBasedMatch().getId();
        long first = activeTurn(matchId).getPlayerId();
        submit(matchId, first, T0.plusSeconds(30), "QUEUED", null, null);

        finalizerAt(T0.plusSeconds(40)).finishByAdmin(matchId, MatchOutcome.DRAW, MatchFinishReason.FORFEIT);
        flushAndClear();

        assertThat(turnsOf(matchId)).singleElement().satisfies(turn -> {
            assertThat(turn.getStatus()).isEqualTo(MatchTurnStatus.SUBMITTED);
            assertThat(turn.getCompletedAt()).isEqualTo(T0.plusSeconds(40));
        });
    }

    @Test
    void schemaRefusesTwoTurnsWithTheSameNumber() {
        long matchId = startTurnBasedMatch().getId();

        assertThatThrownBy(() -> turnRepository.saveAndFlush(
                MatchTurn.open(matchId, 1, coderA, T0, TurnBasedRules.TURN_DURATION)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
