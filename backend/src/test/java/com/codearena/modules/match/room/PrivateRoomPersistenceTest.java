package com.codearena.modules.match.room;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.engine.adapter.JdbcMatchSubmissionLedger;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.RoomMode;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.queue.adapter.JdbcPlayerDirectory;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchTurnRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import com.codearena.modules.match.repository.PrivateRoomKickRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import com.codearena.modules.match.room.dto.CreateRoomRequest;
import com.codearena.modules.match.room.dto.RoomResponse;
import com.codearena.modules.match.room.dto.RoomStartResponse;
import com.codearena.modules.match.selector.AdaptiveProblemSelector;
import com.codearena.modules.match.selector.adapter.JdbcProblemCatalog;
import com.codearena.modules.match.turnbased.TurnBasedEngine;
import com.codearena.modules.match.turnbased.TurnBasedRules;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static com.codearena.modules.match.room.RoomTestData.IP;
import static com.codearena.modules.match.room.RoomTestData.clockAt;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Private Room flows against the real {@code V2__init_core_schema.sql} + seed data (Flyway on H2 in PostgreSQL
 * mode, Hibernate {@code ddl-auto=validate}): the entity mappings (incl. the composite key of
 * {@code private_room_kicked_users}), the row-lock and idle queries, the {@code users} row lock, and a full
 * create → join → consent → ready → start flow whose {@code matches} row must satisfy every CHECK of V2, and the
 * {@code private_rooms.mode} column of V6 with the start of a TURN_BASED room (Task #27).
 */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:private_room_persistence;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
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
class PrivateRoomPersistenceTest {

    private static final Instant T0 = Instant.parse("2026-11-30T05:22:00Z");

    @Autowired
    private PrivateRoomRepository roomRepository;
    @Autowired
    private PrivateRoomKickRepository kickRepository;
    @Autowired
    private MatchRepository matchRepository;
    @Autowired
    private MatchmakingQueueRepository queueRepository;
    @Autowired
    private JdbcPlayerDirectory playerDirectory;
    @Autowired
    private AdaptiveProblemSelector problemSelector;
    @Autowired
    private MatchTurnRepository turnRepository;
    @Autowired
    private JdbcMatchSubmissionLedger submissionLedger;
    @Autowired
    private ApplicationEventPublisher eventPublisher;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private EntityManager entityManager;

    private final RoomCodeGuessLimiter guessLimiter =
            new RoomCodeGuessLimiter(5, 20, Duration.ofMinutes(1), clockAt(T0));

    private long coderA;
    private long coderB;
    private long proCoder;

    @BeforeEach
    void setUp() {
        coderA = userId("coder_a");
        coderB = userId("coder_b");
        proCoder = userId("pro_coder");
    }

    private long userId(String username) {
        Long id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
        assertThat(id).isNotNull();
        return id;
    }

    private PrivateRoomService serviceAt(Instant now) {
        return new PrivateRoomService(roomRepository, kickRepository, matchRepository, queueRepository,
                playerDirectory, problemSelector, new RoomCodeGenerator(), guessLimiter,
                new TurnBasedEngine(turnRepository, submissionLedger, eventPublisher), eventPublisher, clockAt(now));
    }

    private void flushAndClear() {
        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void fullRankedFlowFromCreateToStartPersistsValidRows() {
        RoomResponse created = serviceAt(T0).create(coderA, new CreateRoomRequest(45, true, null));
        String code = created.roomCode();
        assertThat(code).matches("[A-HJ-NP-Z2-9]{6}");

        serviceAt(T0.plusSeconds(10)).join(code.toLowerCase(), coderB, IP);
        serviceAt(T0.plusSeconds(20)).rankedConsent(code, coderB, IP, true);
        serviceAt(T0.plusSeconds(30)).ready(code, coderA, IP, true);
        serviceAt(T0.plusSeconds(31)).ready(code, coderB, IP, true);
        flushAndClear();

        RoomStartResponse started = serviceAt(T0.plusSeconds(40)).start(code, coderA, IP);
        flushAndClear();

        PrivateRoom room = roomRepository.findByRoomCode(code).orElseThrow();
        assertThat(room.getStatus()).isEqualTo(PrivateRoomStatus.IN_PROGRESS);
        assertThat(room.getGuestId()).isEqualTo(coderB);
        assertThat(room.isRanked()).isTrue();
        assertThat(room.getLastActivityAt()).isEqualTo(T0.plusSeconds(40));

        Match match = matchRepository.findById(started.matchId()).orElseThrow();
        assertThat(match.getMode()).isEqualTo(MatchMode.PRIVATE_ROOM);
        assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
        assertThat(match.isRanked()).isTrue();
        assertThat(match.getPrivateRoomId()).isEqualTo(room.getId());
        assertThat(match.getPlayerAId()).isEqualTo(coderA);
        assertThat(match.getPlayerBId()).isEqualTo(coderB);
        assertThat(match.getPlayerAEloBefore()).isEqualTo(1200);
        assertThat(match.getPlayerBEloBefore()).isEqualTo(1240);
        assertThat(match.bothReady()).isTrue();
        assertThat(match.getProblemId()).isNotNull();
        assertThat(match.getDurationSeconds()).isEqualTo(45 * 60);
        assertThat(match.getStartedAt()).isEqualTo(T0.plusSeconds(40));
        assertThat(match.getReadyDeadlineAt()).isNull();

        // The match engine sees it like any other running match.
        assertThat(matchRepository.findActiveMatchOf(coderB)).map(Match::getId).contains(started.matchId());
        assertThat(matchRepository.findFirstByPrivateRoomIdAndStatusInOrderByCreatedAtDesc(room.getId(),
                MatchStatus.ACTIVE)).map(Match::getId).contains(started.matchId());
    }

    @Test
    void kickedUserIsStoredAndCannotRejoin() {
        String code = serviceAt(T0).create(coderA, CreateRoomRequest.defaults()).roomCode();
        serviceAt(T0.plusSeconds(5)).join(code, coderB, IP);

        serviceAt(T0.plusSeconds(10)).kick(code, coderA, IP);
        flushAndClear();

        long roomId = roomRepository.findByRoomCode(code).orElseThrow().getId();
        assertThat(kickRepository.existsByRoomIdAndUserId(roomId, coderB)).isTrue();
        Map<String, Object> row = jdbc.queryForMap(
                "SELECT room_id, user_id FROM private_room_kicked_users WHERE room_id = ?", roomId);
        assertThat(((Number) row.get("user_id")).longValue()).isEqualTo(coderB);

        assertThatThrownBy(() -> serviceAt(T0.plusSeconds(20)).join(code, coderB, IP))
                .isInstanceOfSatisfying(ApiException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
        // Somebody else can still join.
        assertThat(serviceAt(T0.plusSeconds(30)).join(code, proCoder, IP).guestId()).isEqualTo(proCoder);
    }

    @Test
    void oneOpenRoomPerUserAndNoRoomWhileSearching() {
        String code = serviceAt(T0).create(coderA, CreateRoomRequest.defaults()).roomCode();
        flushAndClear();

        assertThatThrownBy(() -> serviceAt(T0.plusSeconds(1)).create(coderA, CreateRoomRequest.defaults()))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage(PrivateRoomService.ACTIVE_ROOM);

        MatchmakingQueueEntry searching = new MatchmakingQueueEntry(coderB);
        searching.startSearching(1240, 100, T0, T0.plusSeconds(180));
        queueRepository.saveAndFlush(searching);
        assertThatThrownBy(() -> serviceAt(T0.plusSeconds(2)).join(code, coderB, IP))
                .isInstanceOf(MatchConflictException.class)
                .hasMessage(PrivateRoomService.IN_QUEUE);
    }

    @Test
    void idleQueryOnlyListsOpenRoomsPastTheCutoffAndExpiryClosesThem() {
        String idle = serviceAt(T0).create(coderA, CreateRoomRequest.defaults()).roomCode();
        String fresh = serviceAt(T0.plusSeconds(600)).create(coderB, CreateRoomRequest.defaults()).roomCode();
        String closed = serviceAt(T0).create(proCoder, CreateRoomRequest.defaults()).roomCode();
        serviceAt(T0.plusSeconds(1)).leave(closed, proCoder, IP);
        flushAndClear();

        Instant sweepAt = T0.plusSeconds(15 * 60);
        long idleId = roomRepository.findByRoomCode(idle).orElseThrow().getId();
        assertThat(roomRepository.findIdleRoomIds(PrivateRoomStatus.OPEN, sweepAt.minus(RoomTimingRules.IDLE_TIMEOUT)))
                .containsExactly(idleId);

        assertThat(serviceAt(sweepAt).expireIfIdle(idleId)).isTrue();
        flushAndClear();

        assertThat(roomRepository.findByRoomCode(idle).orElseThrow().getStatus()).isEqualTo(PrivateRoomStatus.CLOSED);
        assertThat(roomRepository.findByRoomCode(fresh).orElseThrow().getStatus())
                .isEqualTo(PrivateRoomStatus.WAITING);
        // The host of a closed room is free again.
        assertThat(roomRepository.findActiveRoomOf(coderA)).isEmpty();
    }

    @Test
    void lockQueriesRunOnTheRealSchema() {
        String code = serviceAt(T0).create(coderA, CreateRoomRequest.defaults()).roomCode();
        flushAndClear();

        assertThat(roomRepository.findByRoomCodeForUpdate(code)).isPresent();
        assertThat(roomRepository.findByIdForUpdate(roomRepository.findByRoomCode(code).orElseThrow().getId()))
                .isPresent();
        assertThat(roomRepository.existsByRoomCode(code)).isTrue();
        assertThat(playerDirectory.lockPlayer(coderA)).hasValueSatisfying(player -> {
            assertThat(player.displayName()).isNotBlank();
            assertThat(player.eloRating()).isEqualTo(1200);
        });
        assertThat(playerDirectory.lockPlayer(-1L)).isEmpty();
    }

    @Test
    void unknownCodeIsNotFound() {
        assertThatThrownBy(() -> serviceAt(T0).get("ZZZZZZ", coderA, IP))
                .isInstanceOfSatisfying(ApiException.class,
                        ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // ---------------------------------------------------------------------------------------------
    // Task #27: private_rooms.mode (V6) and TURN_BASED rooms
    // ---------------------------------------------------------------------------------------------

    @Test
    void v6ModeColumnDefaultsToSoloAndOnlyAcceptsKnownModes() {
        jdbc.update("INSERT INTO private_rooms (room_code, host_id) VALUES ('MODE22', ?)", coderA);
        assertThat(jdbc.queryForObject("SELECT mode FROM private_rooms WHERE room_code = 'MODE22'", String.class))
                .isEqualTo("SOLO");

        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO private_rooms (room_code, host_id, mode) VALUES ('MODE33', ?, 'TEAM')", coderB))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void turnBasedRoomStartsATurnBasedMatchWithItsFirstTurnInTheSameTransaction() {
        RoomResponse created = serviceAt(T0).create(coderA, new CreateRoomRequest(15, false, RoomMode.TURN_BASED));
        String code = created.roomCode();
        assertThat(created.mode()).isEqualTo(RoomMode.TURN_BASED);
        serviceAt(T0.plusSeconds(10)).join(code, coderB, IP);
        serviceAt(T0.plusSeconds(20)).ready(code, coderA, IP, true);
        serviceAt(T0.plusSeconds(21)).ready(code, coderB, IP, true);
        flushAndClear();

        RoomStartResponse started = serviceAt(T0.plusSeconds(30)).start(code, coderA, IP);
        flushAndClear();

        PrivateRoom room = roomRepository.findByRoomCode(code).orElseThrow();
        assertThat(room.getMode()).isEqualTo(RoomMode.TURN_BASED);
        assertThat(room.getDurationMinutes()).isEqualTo(TurnBasedRules.MATCH_DURATION_MINUTES);
        assertThat(jdbc.queryForObject("SELECT mode FROM private_rooms WHERE room_code = ?", String.class, code))
                .isEqualTo("TURN_BASED");

        Match match = matchRepository.findById(started.matchId()).orElseThrow();
        assertThat(match.getMode()).isEqualTo(MatchMode.TURN_BASED);
        assertThat(match.getStatus()).isEqualTo(MatchStatus.IN_PROGRESS);
        assertThat(match.getDurationSeconds()).isEqualTo(TurnBasedRules.MATCH_DURATION_SECONDS);

        List<MatchTurn> turns = turnRepository.findByMatchIdOrderByTurnNumberAsc(match.getId());
        assertThat(turns).singleElement().satisfies(turn -> {
            assertThat(turn.getTurnNumber()).isEqualTo(1);
            assertThat(turn.getPlayerId()).isIn(coderA, coderB);
            assertThat(turn.getStatus()).isEqualTo(MatchTurnStatus.ACTIVE);
            assertThat(turn.getStartedAt()).isEqualTo(T0.plusSeconds(30));
            assertThat(turn.getDeadlineAt()).isEqualTo(T0.plusSeconds(30).plus(TurnBasedRules.TURN_DURATION));
            assertThat(turn.getCompletedAt()).isNull();
        });
    }
}
