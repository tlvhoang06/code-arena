package com.codearena.modules.match.room;

import com.codearena.modules.match.exception.RoomCodeGuessLimitException;
import com.codearena.modules.match.room.RoomTestData.MutableClock;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static com.codearena.modules.match.room.RoomTestData.IP;
import static com.codearena.modules.match.room.RoomTestData.NOW;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Sliding-window limit of unknown room codes: 5 per user and 20 per IP per minute (api-contract 7.3.3). */
class RoomCodeGuessLimiterTest {

    private final MutableClock clock = new MutableClock(NOW);
    private final RoomCodeGuessLimiter limiter = new RoomCodeGuessLimiter(5, 20, Duration.ofMinutes(1), clock);

    private void miss(long userId, String ip, int times) {
        for (int i = 0; i < times; i++) {
            limiter.checkAllowed(userId, ip);
            limiter.recordMiss(userId, ip);
        }
    }

    @Test
    void fiveMissesAreAllowedTheSixthRequestIsTooManyRequests() {
        miss(1L, IP, 5);

        assertThatThrownBy(() -> limiter.checkAllowed(1L, IP))
                .isInstanceOfSatisfying(RoomCodeGuessLimitException.class, ex -> {
                    assertThat(ex.getStatus().value()).isEqualTo(429);
                    assertThat(ex.getRetryAfterSeconds()).isEqualTo(60);
                });
    }

    @Test
    void retryAfterCountsFromTheOldestMissInTheWindowAndTheBlockLiftsWhenItLeaves() {
        for (int i = 0; i < 5; i++) {
            limiter.recordMiss(1L, IP);
            clock.advance(Duration.ofSeconds(10));
        }
        // Misses at t = 0, 10, 20, 30, 40; now t = 50 → the first one leaves the window at t = 60.
        assertThatThrownBy(() -> limiter.checkAllowed(1L, IP))
                .isInstanceOfSatisfying(RoomCodeGuessLimitException.class,
                        ex -> assertThat(ex.getRetryAfterSeconds()).isEqualTo(10));

        clock.advance(Duration.ofSeconds(10));
        assertThatCode(() -> limiter.checkAllowed(1L, IP)).doesNotThrowAnyException();
    }

    @Test
    void retryAfterIsRoundedUpToAWholeSecond() {
        miss(1L, IP, 5);
        clock.advance(Duration.ofMillis(59_500));

        assertThatThrownBy(() -> limiter.checkAllowed(1L, IP))
                .isInstanceOfSatisfying(RoomCodeGuessLimitException.class,
                        ex -> assertThat(ex.getRetryAfterSeconds()).isEqualTo(1));
    }

    @Test
    void usersAreLimitedIndependently() {
        miss(1L, "198.51.100.1", 5);

        assertThatCode(() -> limiter.checkAllowed(2L, "198.51.100.2")).doesNotThrowAnyException();
    }

    @Test
    void oneIpIsLimitedAcrossAllItsAccounts() {
        // 4 accounts × 5 misses = 20 from one IP: a fresh account on the same IP is blocked too.
        for (long user = 1; user <= 4; user++) {
            miss(user, IP, 5);
        }

        assertThatThrownBy(() -> limiter.checkAllowed(99L, IP)).isInstanceOf(RoomCodeGuessLimitException.class);
        assertThatCode(() -> limiter.checkAllowed(99L, "198.51.100.9")).doesNotThrowAnyException();
    }

    @Test
    void withoutIpOnlyTheUserIsCounted() {
        miss(1L, null, 5);

        assertThatThrownBy(() -> limiter.checkAllowed(1L, null)).isInstanceOf(RoomCodeGuessLimitException.class);
        assertThatCode(() -> limiter.checkAllowed(2L, IP)).doesNotThrowAnyException();
    }

    @Test
    void purgeDropsKeysWhoseMissesLeftTheWindow() {
        miss(1L, IP, 2);
        assertThat(limiter.trackedKeys()).isEqualTo(2);

        clock.advance(Duration.ofSeconds(30));
        limiter.purgeExpired();
        assertThat(limiter.trackedKeys()).isEqualTo(2);

        clock.advance(Duration.ofSeconds(30));
        limiter.purgeExpired();
        assertThat(limiter.trackedKeys()).isZero();
    }

    @Test
    void limitsMustBePositive() {
        assertThatThrownBy(() -> new RoomCodeGuessLimiter(0, 20, Duration.ofMinutes(1), clock))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new RoomCodeGuessLimiter(5, 20, Duration.ZERO, clock))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new RoomCodeGuessLimiter(5, 0, Duration.ofMinutes(1), clock))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> new RoomCodeGuessLimiter(5, 20, Duration.ofSeconds(-1), clock))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void checkingAfterTheWindowForgetsTheOldMissesWithoutWaitingForThePurge() {
        miss(1L, IP, 5);
        clock.advance(Duration.ofMinutes(1));

        assertThatCode(() -> limiter.checkAllowed(1L, IP)).doesNotThrowAnyException();
        assertThat(limiter.trackedKeys()).isZero();
    }
}
