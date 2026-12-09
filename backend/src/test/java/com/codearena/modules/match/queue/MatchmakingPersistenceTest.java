package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.queue.adapter.JdbcPlayerDirectory;
import com.codearena.modules.match.queue.adapter.PublishedProblemFallbackSelector;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Runs the match-module JPA mappings, JPQL/native queries and JDBC adapters against the real
 * {@code V2__init_core_schema.sql} + seed data (Flyway on H2 in PostgreSQL mode, Hibernate
 * {@code ddl-auto=validate}). A column/table name that does not match V2 fails this test.
 */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:match_queue_persistence;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({JdbcPlayerDirectory.class, PublishedProblemFallbackSelector.class})
class MatchmakingPersistenceTest {

    /** Built per test with a clock frozen at {@code NOW}; runs inside the test's transaction. */
    private MatchmakingEngine engine;
    @Autowired
    private ApplicationEventPublisher eventPublisher;
    @Autowired
    private MatchmakingQueueRepository queueRepository;
    @Autowired
    private MatchRepository matchRepository;
    @Autowired
    private PrivateRoomRepository privateRoomRepository;
    @Autowired
    private JdbcPlayerDirectory playerDirectory;
    @Autowired
    private PublishedProblemFallbackSelector problemSelector;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private EntityManager entityManager;

    @BeforeEach
    void setUp() {
        engine = new MatchmakingEngine(queueRepository, matchRepository, playerDirectory, problemSelector,
                eventPublisher, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private long userId(String username) {
        Long id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
        assertThat(id).isNotNull();
        return id;
    }

    private MatchmakingQueueEntry enqueue(long userId, int elo, Instant joinedAt) {
        MatchmakingQueueEntry entry = new MatchmakingQueueEntry(userId);
        entry.startSearching(elo, EloPairingPolicy.INITIAL_TOLERANCE, joinedAt, joinedAt.plus(EloPairingPolicy.MAX_WAIT));
        return queueRepository.saveAndFlush(entry);
    }

    @Test
    void sweepCreatesReadyMatchRowThatSatisfiesV2Constraints() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        long proCoder = userId("pro_coder");
        enqueue(coderA, 1200, NOW.minusSeconds(10));
        enqueue(coderB, 1240, NOW.minusSeconds(5));
        enqueue(proCoder, 1850, NOW.minusSeconds(2));

        MatchingCycleResult result = engine.pairPlayers();
        entityManager.flush();
        entityManager.clear();

        assertThat(result.createdMatches()).hasSize(1);
        long matchId = result.matchIdFor(coderA).orElseThrow();
        Map<String, Object> row = jdbc.queryForMap("SELECT * FROM matches WHERE id = ?", matchId);
        assertThat(row.get("mode")).isEqualTo("SOLO_RANKED");
        assertThat(row.get("status")).isEqualTo("READY");
        assertThat(row.get("is_ranked")).isEqualTo(true);
        assertThat(((Number) row.get("player_a_id")).longValue()).isEqualTo(coderA);
        assertThat(((Number) row.get("player_b_id")).longValue()).isEqualTo(coderB);
        assertThat(((Number) row.get("player_a_elo_before")).intValue()).isEqualTo(1200);
        assertThat(((Number) row.get("player_b_elo_before")).intValue()).isEqualTo(1240);
        assertThat(row.get("problem_id")).isNotNull();
        assertThat(row.get("ready_deadline_at")).isNotNull();

        assertThat(queueRepository.findByUserId(coderA).orElseThrow().getStatus()).isEqualTo(QueueStatus.MATCHED);
        assertThat(queueRepository.findByUserId(coderB).orElseThrow().getStatus()).isEqualTo(QueueStatus.MATCHED);
        assertThat(queueRepository.findByUserId(proCoder).orElseThrow().getStatus()).isEqualTo(QueueStatus.SEARCHING);

        Match stored = matchRepository.findActiveMatchOf(coderB).orElseThrow();
        assertThat(stored.getId()).isEqualTo(matchId);
        assertThat(stored.getReadyDeadlineAt()).isEqualTo(NOW.plusSeconds(15));
        assertThat(matchRepository.findByPlayerAndModeCreatedSince(coderA, MatchMode.SOLO_RANKED, NOW.minusSeconds(10)))
                .extracting(Match::getId).containsExactly(matchId);
        assertThat(matchRepository.findByPlayerAndModeCreatedSince(coderA, MatchMode.SOLO_RANKED, NOW.plusSeconds(1)))
                .isEmpty();
    }

    @Test
    void lockSearchingEntriesReturnsOnlySearchingRowsOldestFirst() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        long proCoder = userId("pro_coder");
        enqueue(coderB, 1240, NOW.minusSeconds(5));
        enqueue(coderA, 1200, NOW.minusSeconds(30));
        MatchmakingQueueEntry cancelled = enqueue(proCoder, 1850, NOW.minusSeconds(60));
        cancelled.setStatus(QueueStatus.CANCELLED);
        queueRepository.saveAndFlush(cancelled);

        List<MatchmakingQueueEntry> locked = queueRepository.lockSearchingEntries();

        assertThat(locked).extracting(MatchmakingQueueEntry::getUserId).containsExactly(coderA, coderB);
        assertThat(queueRepository.findByUserIdForUpdate(proCoder)).isPresent();
    }

    @Test
    void expiryStepExpiresOnlySearchingEntriesThatReachedThreeMinutes() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        long proCoder = userId("pro_coder");
        enqueue(coderA, 1200, NOW.minusSeconds(180));      // expires_at == NOW → expired (boundary)
        enqueue(coderB, 1240, NOW.minusSeconds(179));      // 1s left → untouched
        MatchmakingQueueEntry cancelled = enqueue(proCoder, 1850, NOW.minusSeconds(400));
        cancelled.setStatus(QueueStatus.CANCELLED);         // past expiry but not SEARCHING → untouched
        queueRepository.saveAndFlush(cancelled);

        List<MatchmakingQueueEntry> expired = engine.expireStaleEntries();
        entityManager.flush();
        entityManager.clear();

        assertThat(expired).extracting(MatchmakingQueueEntry::getUserId).containsExactly(coderA);
        assertThat(queueRepository.findByUserId(coderA).orElseThrow().getStatus()).isEqualTo(QueueStatus.EXPIRED);
        assertThat(queueRepository.findByUserId(coderB).orElseThrow().getStatus()).isEqualTo(QueueStatus.SEARCHING);
        assertThat(queueRepository.findByUserId(proCoder).orElseThrow().getStatus()).isEqualTo(QueueStatus.CANCELLED);
    }

    @Test
    void purgeDeletesOnlyFinishedEntriesPastTheirWindow() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        long proCoder = userId("pro_coder");
        MatchmakingQueueEntry oldMatched = enqueue(coderA, 1200, NOW.minusSeconds(400));
        oldMatched.setStatus(QueueStatus.MATCHED);
        MatchmakingQueueEntry recentCancelled = enqueue(coderB, 1240, NOW.minusSeconds(20));
        recentCancelled.setStatus(QueueStatus.CANCELLED);
        enqueue(proCoder, 1850, NOW.minusSeconds(400));
        queueRepository.flush();

        int deleted = engine.purgeFinishedEntries(NOW);
        entityManager.clear();

        assertThat(deleted).isEqualTo(1);
        assertThat(queueRepository.findByUserId(coderA)).isEmpty();
        assertThat(queueRepository.findByUserId(coderB)).isPresent();
        // A SEARCHING row is never purged, even past expiry: the sweep must expire it first (QUEUE_EXPIRED).
        assertThat(queueRepository.findByUserId(proCoder)).isPresent();
    }

    @Test
    void activeRoomLookupMatchesHostOrGuestInActiveStatuses() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        PrivateRoom room = new PrivateRoom("A3B7K9", coderA, NOW);
        room.setGuestId(coderB);
        room = privateRoomRepository.saveAndFlush(room);

        assertThat(privateRoomRepository.findActiveRoomOf(coderA)).isPresent();
        assertThat(privateRoomRepository.findActiveRoomOf(coderB)).isPresent();
        assertThat(matchRepository.findFirstByPrivateRoomIdAndStatusInOrderByCreatedAtDesc(room.getId(), MatchStatus.ACTIVE))
                .isEmpty();

        room.setStatus(PrivateRoomStatus.CLOSED);
        privateRoomRepository.saveAndFlush(room);
        assertThat(privateRoomRepository.findActiveRoomOf(coderA)).isEmpty();
    }

    @Test
    void playerDirectoryReadsDisplayNameAndEloFromUsers() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");

        assertThat(playerDirectory.findPlayer(coderA)).contains(new PlayerSnapshot(coderA, "Coder A", 1200));
        assertThat(playerDirectory.findPlayer(-1L)).isEmpty();
        assertThat(playerDirectory.findPlayers(List.of(coderA, coderB)))
                .containsEntry(coderB, new PlayerSnapshot(coderB, "Coder B", 1240))
                .hasSize(2);
        assertThat(playerDirectory.findPlayers(List.of())).isEmpty();
    }

    @Test
    void fallbackSelectorPicksPublishedProblemClosestToAverageElo() {
        Long problemId = problemSelector.selectProblem(1L, 800, 2L, 800).orElseThrow();

        Map<String, Object> problem = jdbc.queryForMap(
                "SELECT status, elo_difficulty FROM problems WHERE id = ?", problemId);
        assertThat(problem.get("status")).isEqualTo("PUBLISHED");
        assertThat(((Number) problem.get("elo_difficulty")).intValue()).isEqualTo(800);
    }
}
