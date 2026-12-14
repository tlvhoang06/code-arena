package com.codearena.modules.match.engine;

import com.codearena.modules.match.entity.Match;
import org.junit.jupiter.api.Test;

import java.time.Instant;

import static com.codearena.modules.match.engine.EngineTestData.MATCH_ID;
import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_A;
import static com.codearena.modules.match.engine.EngineTestData.PLAYER_B;
import static com.codearena.modules.match.engine.EngineTestData.clockAt;
import static com.codearena.modules.match.engine.EngineTestData.inProgressMatch;
import static org.assertj.core.api.Assertions.assertThat;

class MatchPresenceTrackerTest {

    /** Tracker started before the match: the match start is the baseline. */
    private final MatchPresenceTracker tracker = new MatchPresenceTracker(clockAt(NOW.minusSeconds(3600)));
    private final Match match = inProgressMatch(NOW);

    @Test
    void withoutHeartbeatThePlayerIsLastSeenAtTheStart() {
        assertThat(tracker.lastSeen(match, PLAYER_A)).isEqualTo(NOW);
        assertThat(tracker.forfeitDeadline(match, PLAYER_A))
                .isEqualTo(new ForfeitDeadline(NOW.plusSeconds(180), MatchFinishReason.OPPONENT_DISCONNECTED));
    }

    @Test
    void afterARestartEveryPlayerGetsAFreshGracePeriod() {
        Instant restartedAt = NOW.plusSeconds(600);
        MatchPresenceTracker restarted = new MatchPresenceTracker(clockAt(restartedAt));

        assertThat(restarted.lastSeen(match, PLAYER_A)).isEqualTo(restartedAt);
        assertThat(restarted.forfeitDeadline(match, PLAYER_A).at()).isEqualTo(restartedAt.plusSeconds(180));
    }

    @Test
    void heartbeatMovesTheDisconnectDeadlineAndNeverGoesBack() {
        tracker.heartbeat(MATCH_ID, PLAYER_A, NOW.plusSeconds(100));
        tracker.heartbeat(MATCH_ID, PLAYER_A, NOW.plusSeconds(90));

        assertThat(tracker.lastSeen(match, PLAYER_A)).isEqualTo(NOW.plusSeconds(100));
        assertThat(tracker.forfeitDeadline(match, PLAYER_A).at()).isEqualTo(NOW.plusSeconds(280));
        assertThat(tracker.lastSeen(match, PLAYER_B)).isEqualTo(NOW);
    }

    @Test
    void tabLeaveDeadlineIsThirtySecondsAndRepeatedLeaveKeepsTheFirstInstant() {
        tracker.heartbeat(MATCH_ID, PLAYER_A, NOW.plusSeconds(100));
        assertThat(tracker.tabLeft(MATCH_ID, PLAYER_A, NOW.plusSeconds(100))).isEqualTo(NOW.plusSeconds(100));
        assertThat(tracker.tabLeft(MATCH_ID, PLAYER_A, NOW.plusSeconds(120))).isEqualTo(NOW.plusSeconds(100));

        assertThat(tracker.forfeitDeadline(match, PLAYER_A))
                .isEqualTo(new ForfeitDeadline(NOW.plusSeconds(130), MatchFinishReason.OPPONENT_TAB_LEAVE));
    }

    @Test
    void returningToTheTabClearsTheTabDeadline() {
        tracker.tabLeft(MATCH_ID, PLAYER_A, NOW.plusSeconds(10));
        tracker.tabReturned(MATCH_ID, PLAYER_A);

        assertThat(tracker.forfeitDeadline(match, PLAYER_A).reason()).isEqualTo(MatchFinishReason.OPPONENT_DISCONNECTED);
    }

    @Test
    void anEarlierDisconnectDeadlineWinsOverALaterTabDeadline() {
        tracker.tabLeft(MATCH_ID, PLAYER_A, NOW.plusSeconds(170));

        assertThat(tracker.forfeitDeadline(match, PLAYER_A))
                .isEqualTo(new ForfeitDeadline(NOW.plusSeconds(180), MatchFinishReason.OPPONENT_DISCONNECTED));
    }

    @Test
    void disconnectIsAnnouncedOncePerSilence() {
        assertThat(tracker.shouldAnnounceDisconnect(match, PLAYER_A, NOW.plusSeconds(29))).isFalse();
        assertThat(tracker.shouldAnnounceDisconnect(match, PLAYER_A, NOW.plusSeconds(30))).isTrue();
        assertThat(tracker.shouldAnnounceDisconnect(match, PLAYER_A, NOW.plusSeconds(45))).isFalse();

        tracker.heartbeat(MATCH_ID, PLAYER_A, NOW.plusSeconds(50));
        assertThat(tracker.shouldAnnounceDisconnect(match, PLAYER_A, NOW.plusSeconds(60))).isFalse();
        assertThat(tracker.shouldAnnounceDisconnect(match, PLAYER_A, NOW.plusSeconds(80))).isTrue();
    }

    @Test
    void forgetDropsEverythingOfTheMatch() {
        tracker.heartbeat(MATCH_ID, PLAYER_A, NOW.plusSeconds(100));
        tracker.tabLeft(MATCH_ID, PLAYER_B, NOW.plusSeconds(100));
        tracker.shouldAnnounceDisconnect(match, PLAYER_B, NOW.plusSeconds(200));

        tracker.forget(MATCH_ID);

        assertThat(tracker.lastSeen(match, PLAYER_A)).isEqualTo(NOW);
        assertThat(tracker.forfeitDeadline(match, PLAYER_B).reason()).isEqualTo(MatchFinishReason.OPPONENT_DISCONNECTED);
        assertThat(tracker.shouldAnnounceDisconnect(match, PLAYER_B, NOW.plusSeconds(200))).isTrue();
    }
}
