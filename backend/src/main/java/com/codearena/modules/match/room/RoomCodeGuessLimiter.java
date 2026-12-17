package com.codearena.modules.match.room;

import com.codearena.modules.match.exception.RoomCodeGuessLimitException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Brute-force protection of room codes (api-contract 7.3.3, 429). A room is "private" only as long as its
 * 6-character code cannot be guessed, so every request that names a code which does not exist counts as a
 * <b>miss</b>, on every {@code /api/rooms/{code}/**} endpoint and on {@code POST /api/rooms/join}: otherwise
 * {@code GET /api/rooms/{code}} (or the 403-vs-404 of the other endpoints) would be an unlimited oracle.
 *
 * <p>Sliding window per key: at most {@code per-user} misses per user and {@code per-ip} misses per client IP
 * within {@code window} (defaults 5 / 20 per minute). Once a key is at its limit, every room-code request of
 * that user/IP gets 429 until its oldest miss leaves the window ({@code Retry-After}). Successful requests
 * neither count nor reset the window, so creating one's own room cannot be used to reset it.
 *
 * <p>In memory ({@link ConcurrentHashMap}; each key's deque is only touched inside {@code compute}, which is
 * atomic per key): enough for the single-instance MVP, lost on restart (acceptable: it only delays an attacker
 * by one window). Several instances would need a shared store such as Redis. The IP is the servlet's
 * {@code remoteAddr}; behind a trusted reverse proxy, enable {@code server.forward-headers-strategy} so it is
 * the real client IP (never trust a raw {@code X-Forwarded-For} header).
 */
@Component
public class RoomCodeGuessLimiter {

    private final int maxMissesPerUser;
    private final int maxMissesPerIp;
    private final Duration window;
    private final Clock clock;
    private final ConcurrentHashMap<String, Deque<Instant>> misses = new ConcurrentHashMap<>();

    @Autowired
    public RoomCodeGuessLimiter(
            @Value("${app.room.guess-limit.per-user:5}") int maxMissesPerUser,
            @Value("${app.room.guess-limit.per-ip:20}") int maxMissesPerIp,
            @Value("${app.room.guess-limit.window:PT1M}") Duration window
    ) {
        this(maxMissesPerUser, maxMissesPerIp, window, Clock.systemUTC());
    }

    RoomCodeGuessLimiter(int maxMissesPerUser, int maxMissesPerIp, Duration window, Clock clock) {
        if (maxMissesPerUser < 1 || maxMissesPerIp < 1 || window.isZero() || window.isNegative()) {
            throw new IllegalArgumentException("Room code guess limits must be positive");
        }
        this.maxMissesPerUser = maxMissesPerUser;
        this.maxMissesPerIp = maxMissesPerIp;
        this.window = window;
        this.clock = clock;
    }

    /**
     * @throws RoomCodeGuessLimitException (429) if the user or the IP is at its limit of misses
     */
    public void checkAllowed(long userId, String clientIp) {
        Instant now = clock.instant();
        long retryAfter = Math.max(
                secondsUntilAllowed(userKey(userId), maxMissesPerUser, now),
                clientIp == null ? 0 : secondsUntilAllowed(ipKey(clientIp), maxMissesPerIp, now)
        );
        if (retryAfter > 0) {
            throw new RoomCodeGuessLimitException(retryAfter);
        }
    }

    /** Records one request naming a room code that does not exist. */
    public void recordMiss(long userId, String clientIp) {
        Instant now = clock.instant();
        record(userKey(userId), now);
        if (clientIp != null) {
            record(ipKey(clientIp), now);
        }
    }

    /** Drops the misses that left the window (and empty keys); called periodically by the room sweep. */
    public void purgeExpired() {
        Instant now = clock.instant();
        misses.keySet().forEach(key -> misses.computeIfPresent(key, (k, deque) -> {
            prune(deque, now);
            return deque.isEmpty() ? null : deque;
        }));
    }

    /** Number of keys currently tracked (for tests / monitoring). */
    int trackedKeys() {
        return misses.size();
    }

    private long secondsUntilAllowed(String key, int limit, Instant now) {
        long[] result = {0};
        misses.computeIfPresent(key, (k, deque) -> {
            prune(deque, now);
            if (deque.size() >= limit) {
                // Allowed again once the oldest miss leaves the window. Round up so the client never retries
                // a fraction of a second too early.
                Duration wait = Duration.between(now, deque.peekFirst().plus(window));
                result[0] = Math.max(1, (wait.toMillis() + 999) / 1000);
            }
            return deque.isEmpty() ? null : deque;
        });
        return result[0];
    }

    private void record(String key, Instant now) {
        misses.compute(key, (k, deque) -> {
            Deque<Instant> target = deque != null ? deque : new ArrayDeque<>();
            prune(target, now);
            target.addLast(now);
            return target;
        });
    }

    private void prune(Deque<Instant> deque, Instant now) {
        Instant oldestKept = now.minus(window);
        while (!deque.isEmpty() && !deque.peekFirst().isAfter(oldestKept)) {
            deque.pollFirst();
        }
    }

    private static String userKey(long userId) {
        return "user:" + userId;
    }

    private static String ipKey(String clientIp) {
        return "ip:" + clientIp;
    }
}
