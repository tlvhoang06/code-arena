package com.codearena.modules.match.room;

import com.codearena.modules.match.entity.PrivateRoom;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.queue.QueueRegistrar;
import com.codearena.modules.match.room.dto.CreateRoomRequest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static com.codearena.modules.match.room.RoomTestData.IP;
import static org.assertj.core.api.Assertions.assertThat;

/**
 * Lobby races with real transactions and real row locks (full Spring context, Flyway V2 + seed on H2, data
 * committed for real and removed after each test). Mockito cannot show that a lock works; these tests start two
 * requests at the same instant and check that exactly one of them wins:
 * <ul>
 *   <li>two guests joining the same room → the room row lock lets one in, the other sees a full room (409);</li>
 *   <li>one user creating a room while joining the queue, or joining two rooms → the {@code users} row lock
 *       serializes them, so the second one sees the first one's result and gets 409 (never "in both").</li>
 * </ul>
 * H2 is not PostgreSQL, but its {@code SELECT ... FOR UPDATE} blocks the second transaction the same way.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:private_room_concurrency;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1;LOCK_TIMEOUT=10000",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate",
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false",
        "app.room.scheduler.enabled=false"
})
@ActiveProfiles("test")
class PrivateRoomConcurrencyTest {

    @Autowired
    private PrivateRoomService roomService;
    @Autowired
    private QueueRegistrar queueRegistrar;
    @Autowired
    private JdbcTemplate jdbc;

    private long coderA;
    private long coderB;
    private long proCoder;
    private long setter;

    @BeforeEach
    void setUp() {
        coderA = userId("coder_a");
        coderB = userId("coder_b");
        proCoder = userId("pro_coder");
        setter = userId("setter_1");
        cleanUp();
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM private_room_kicked_users");
        jdbc.update("DELETE FROM private_rooms");
        jdbc.update("DELETE FROM matchmaking_queue");
    }

    private long userId(String username) {
        return jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
    }

    /** What one request got: success, or the error. */
    private record Attempt(boolean succeeded, RuntimeException error) {
    }

    private List<Attempt> race(Callable<?> first, Callable<?> second) throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        try {
            Future<Attempt> a = pool.submit(() -> attemptAfter(start, first));
            Future<Attempt> b = pool.submit(() -> attemptAfter(start, second));
            start.countDown();
            return List.of(a.get(30, TimeUnit.SECONDS), b.get(30, TimeUnit.SECONDS));
        } finally {
            pool.shutdownNow();
        }
    }

    private static Attempt attemptAfter(CountDownLatch start, Callable<?> call) throws InterruptedException {
        start.await();
        try {
            call.call();
            return new Attempt(true, null);
        } catch (RuntimeException ex) {
            return new Attempt(false, ex);
        } catch (Exception ex) {
            return new Attempt(false, new IllegalStateException(ex));
        }
    }

    private static RuntimeException theOnlyError(List<Attempt> attempts) {
        assertThat(attempts).filteredOn(Attempt::succeeded).as("exactly one request wins").hasSize(1);
        List<RuntimeException> errors = attempts.stream().map(Attempt::error).filter(e -> e != null).toList();
        assertThat(errors).hasSize(1);
        return errors.get(0);
    }

    private int openRoomsOf(long userId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM private_rooms WHERE (host_id = ? OR guest_id = ?) "
                + "AND status IN ('WAITING', 'READY', 'IN_PROGRESS')", Integer.class, userId, userId);
    }

    @RepeatedTest(3)
    void twoGuestsJoiningTheSameRoomAtOnceLetsExactlyOneIn() throws Exception {
        String code = roomService.create(coderA, CreateRoomRequest.defaults()).roomCode();

        List<Attempt> attempts = race(
                () -> roomService.join(code, coderB, IP),
                () -> roomService.join(code, proCoder, IP));

        assertThat(theOnlyError(attempts)).isInstanceOf(MatchConflictException.class)
                .hasMessage(PrivateRoom.ROOM_FULL);
        Long guest = jdbc.queryForObject("SELECT guest_id FROM private_rooms WHERE room_code = ?", Long.class, code);
        assertThat(guest).isIn(coderB, proCoder);
    }

    @RepeatedTest(3)
    void creatingARoomWhileJoiningTheQueuePutsTheUserInOnlyOneOfThem() throws Exception {
        List<Attempt> attempts = race(
                () -> roomService.create(coderB, CreateRoomRequest.defaults()),
                () -> queueRegistrar.register(coderB, Instant.now()));

        assertThat(theOnlyError(attempts)).isInstanceOf(MatchConflictException.class);
        int searching = jdbc.queryForObject(
                "SELECT COUNT(*) FROM matchmaking_queue WHERE user_id = ? AND status = 'SEARCHING'",
                Integer.class, coderB);
        assertThat(openRoomsOf(coderB) + searching).as("in a room XOR searching").isEqualTo(1);
    }

    @RepeatedTest(3)
    void joiningTwoRoomsAtOnceJoinsOnlyOne() throws Exception {
        String first = roomService.create(coderA, CreateRoomRequest.defaults()).roomCode();
        String second = roomService.create(setter, CreateRoomRequest.defaults()).roomCode();

        List<Attempt> attempts = race(
                () -> roomService.join(first, coderB, IP),
                () -> roomService.join(second, coderB, IP));

        assertThat(theOnlyError(attempts)).isInstanceOf(MatchConflictException.class)
                .hasMessage(PrivateRoomService.ACTIVE_ROOM);
        assertThat(openRoomsOf(coderB)).isEqualTo(1);
    }
}
