package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static com.codearena.modules.match.queue.QueueTestData.searching;
import static org.assertj.core.api.Assertions.assertThat;

class EloPairingPolicyTest {

    @ParameterizedTest(name = "waited {0}s -> tolerance {1}")
    @CsvSource({
            "0, 100",
            "14, 100",
            "15, 150",
            "29, 150",
            "30, 200",
            "45, 250",
            "179, 650",
            "-5, 100"
    })
    void toleranceGrowsBy50Every15Seconds(long waitedSeconds, int expectedTolerance) {
        assertThat(EloPairingPolicy.toleranceFor(waitedSeconds)).isEqualTo(expectedTolerance);
    }

    @Test
    void waitedSecondsNeverNegative() {
        assertThat(EloPairingPolicy.waitedSeconds(NOW.plusSeconds(3), NOW)).isZero();
        assertThat(EloPairingPolicy.waitedSeconds(NOW.minusSeconds(31), NOW)).isEqualTo(31);
        assertThat(EloPairingPolicy.toleranceAt(NOW.minusSeconds(30), NOW)).isEqualTo(200);
    }

    @Test
    @DisplayName("TC-03: ELO gap inside the initial ±100 window is paired")
    void pairsWhenGapWithinInitialWindow() {
        MatchmakingQueueEntry a = searching(1, 1, 1200, NOW);
        MatchmakingQueueEntry b = searching(2, 2, 1290, NOW);

        assertThat(EloPairingPolicy.canPair(a, b, NOW)).isTrue();
    }

    @Test
    void gapExactlyOnTheBoundaryIsPaired() {
        MatchmakingQueueEntry a = searching(1, 1, 1200, NOW);
        MatchmakingQueueEntry b = searching(2, 2, 1300, NOW);

        assertThat(EloPairingPolicy.canPair(a, b, NOW)).isTrue();
    }

    @Test
    @DisplayName("TC-03: ELO gap above the window is not paired")
    void doesNotPairWhenGapExceedsWindow() {
        MatchmakingQueueEntry a = searching(1, 1, 1200, NOW);
        MatchmakingQueueEntry b = searching(2, 2, 1350, NOW);

        assertThat(EloPairingPolicy.canPair(a, b, NOW)).isFalse();
    }

    @Test
    @DisplayName("TC-03: after both waited 30s (±200) the same 150 gap is paired")
    void pairsOnceBothWindowsHaveWidened() {
        MatchmakingQueueEntry a = searching(1, 1, 1200, NOW.minusSeconds(30));
        MatchmakingQueueEntry b = searching(2, 2, 1350, NOW.minusSeconds(30));

        assertThat(EloPairingPolicy.canPair(a, b, NOW)).isTrue();
    }

    @Test
    void usesTheNarrowerWindowOfTheTwoPlayers() {
        // A waited 30s (±200) but B just joined (±100): a gap of 150 is outside B's window.
        MatchmakingQueueEntry a = searching(1, 1, 1200, NOW.minusSeconds(30));
        MatchmakingQueueEntry b = searching(2, 2, 1350, NOW);

        assertThat(EloPairingPolicy.canPair(a, b, NOW)).isFalse();
        assertThat(EloPairingPolicy.canPair(b, a, NOW)).isFalse();
    }

    @Test
    void neverPairsAUserWithThemselves() {
        MatchmakingQueueEntry a = searching(1, 7, 1200, NOW);
        MatchmakingQueueEntry sameUser = searching(2, 7, 1200, NOW);

        assertThat(EloPairingPolicy.canPair(a, sameUser, NOW)).isFalse();
        assertThat(EloPairingPolicy.pairUp(List.of(a, sameUser), NOW)).isEmpty();
    }

    @Test
    void oldestPlayerIsServedFirstWithClosestEloPartner() {
        MatchmakingQueueEntry oldest = searching(1, 1, 1200, NOW.minusSeconds(10));
        MatchmakingQueueEntry farther = searching(2, 2, 1290, NOW.minusSeconds(8));
        MatchmakingQueueEntry closest = searching(3, 3, 1210, NOW.minusSeconds(5));
        MatchmakingQueueEntry leftover = searching(4, 4, 1295, NOW.minusSeconds(2));

        List<EloPairingPolicy.Pair> pairs = EloPairingPolicy.pairUp(List.of(oldest, farther, closest, leftover), NOW);

        assertThat(pairs).hasSize(2);
        assertThat(pairs.get(0).first()).isSameAs(oldest);
        assertThat(pairs.get(0).second()).isSameAs(closest);
        assertThat(pairs.get(1).first()).isSameAs(farther);
        assertThat(pairs.get(1).second()).isSameAs(leftover);
    }

    @Test
    void eachEntryIsUsedAtMostOnce() {
        MatchmakingQueueEntry a = searching(1, 1, 1200, NOW);
        MatchmakingQueueEntry b = searching(2, 2, 1200, NOW);
        MatchmakingQueueEntry c = searching(3, 3, 1200, NOW);

        List<EloPairingPolicy.Pair> pairs = EloPairingPolicy.pairUp(List.of(a, b, c), NOW);

        assertThat(pairs).hasSize(1);
        assertThat(pairs.get(0).first()).isSameAs(a);
        assertThat(pairs.get(0).second()).isSameAs(b);
    }

    @Test
    void emptyOrSingleCandidateListProducesNoPairs() {
        assertThat(EloPairingPolicy.pairUp(List.of(), NOW)).isEmpty();
        assertThat(EloPairingPolicy.pairUp(List.of(searching(1, 1, 1200, NOW)), NOW)).isEmpty();
    }
}
