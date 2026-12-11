package com.codearena.modules.match.selector;

import com.codearena.modules.match.selector.AdaptiveSelectionPolicy.CandidatePool;
import com.codearena.modules.match.selector.port.ProblemCandidate;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AdaptiveSelectionPolicyTest {

    private static final int TARGET = 1300;

    private static ProblemCandidate problem(long id, int elo) {
        return new ProblemCandidate(id, elo);
    }

    @Nested
    class TargetElo {

        @Test
        void isTheAverageOfBothPlayers() {
            assertThat(AdaptiveSelectionPolicy.targetElo(1350, 1280)).isEqualTo(1315);
            assertThat(AdaptiveSelectionPolicy.targetElo(1200, 1200)).isEqualTo(1200);
        }

        @Test
        void roundsAnOddSumDown() {
            assertThat(AdaptiveSelectionPolicy.targetElo(1201, 1200)).isEqualTo(1200);
        }
    }

    @Nested
    class ChoosePool {

        @Test
        void usesTheInitialWindowWhenItHoldsEnoughProblems() {
            List<ProblemCandidate> published = List.of(
                    problem(1, 1250), problem(2, 1300), problem(3, 1400),
                    problem(4, 1500), problem(5, 900));

            CandidatePool pool = AdaptiveSelectionPolicy.choosePool(TARGET, published, Set.of()).orElseThrow();

            assertThat(pool.halfWidth()).isEqualTo(100);
            assertThat(pool.widened()).isFalse();
            assertThat(pool.candidates()).extracting(ProblemCandidate::id).containsExactly(1L, 2L, 3L);
        }

        @Test
        void windowBoundsAreInclusive() {
            List<ProblemCandidate> published = List.of(
                    problem(1, TARGET - 100), problem(2, TARGET + 100), problem(3, TARGET), problem(4, TARGET + 101));

            CandidatePool pool = AdaptiveSelectionPolicy.choosePool(TARGET, published, Set.of()).orElseThrow();

            assertThat(pool.halfWidth()).isEqualTo(100);
            assertThat(pool.candidates()).extracting(ProblemCandidate::id).containsExactly(1L, 2L, 3L);
        }

        @Test
        void widensStepByStepUntilThePoolIsLargeEnough() {
            // ±100 holds 1, ±200 holds 2, ±400 holds 3 → stops at ±400.
            List<ProblemCandidate> published = List.of(
                    problem(1, 1310), problem(2, 1150), problem(3, 1690), problem(4, 2000));

            CandidatePool pool = AdaptiveSelectionPolicy.choosePool(TARGET, published, Set.of()).orElseThrow();

            assertThat(pool.halfWidth()).isEqualTo(400);
            assertThat(pool.widened()).isTrue();
            assertThat(pool.candidates()).extracting(ProblemCandidate::id).containsExactly(1L, 2L, 3L);
        }

        @Test
        void settlesForASmallerPoolOnceTheWideningLimitIsReached() {
            List<ProblemCandidate> published = List.of(problem(1, 1350), problem(2, 2050), problem(3, 2200));

            CandidatePool pool = AdaptiveSelectionPolicy.choosePool(TARGET, published, Set.of()).orElseThrow();

            assertThat(pool.halfWidth()).isEqualTo(800);
            assertThat(pool.candidates()).extracting(ProblemCandidate::id).containsExactly(1L, 2L);
        }

        @Test
        void neverWidensBeyondTheLastStep() {
            List<ProblemCandidate> published = List.of(problem(1, TARGET + 801), problem(2, TARGET - 900));

            assertThat(AdaptiveSelectionPolicy.choosePool(TARGET, published, Set.of())).isEmpty();
        }

        @Test
        void excludedProblemsAreNeverInThePoolAndForceTheWidening() {
            List<ProblemCandidate> published = List.of(
                    problem(1, 1300), problem(2, 1310), problem(3, 1290),
                    problem(4, 1450), problem(5, 1150));

            CandidatePool pool = AdaptiveSelectionPolicy.choosePool(TARGET, published, Set.of(1L, 2L)).orElseThrow();

            assertThat(pool.halfWidth()).isEqualTo(200);
            assertThat(pool.candidates()).extracting(ProblemCandidate::id).containsExactly(3L, 4L, 5L);
        }

        @Test
        void isEmptyRatherThanReusingAnExcludedProblem() {
            List<ProblemCandidate> published = List.of(problem(1, 1300), problem(2, 1500));

            assertThat(AdaptiveSelectionPolicy.choosePool(TARGET, published, Set.of(1L, 2L))).isEmpty();
        }

        @Test
        void isEmptyWithoutAnyPublishedProblem() {
            assertThat(AdaptiveSelectionPolicy.choosePool(TARGET, List.of(), Set.of())).isEmpty();
        }

        @Test
        void poolOrderDoesNotDependOnTheInputOrder() {
            List<ProblemCandidate> published = List.of(problem(9, 1300), problem(4, 1310), problem(7, 1290));

            CandidatePool pool = AdaptiveSelectionPolicy.choosePool(TARGET, published, Set.of()).orElseThrow();

            assertThat(pool.candidates()).extracting(ProblemCandidate::id).containsExactly(4L, 7L, 9L);
        }
    }

    @Nested
    class Pick {

        private final CandidatePool pool = new CandidatePool(100,
                List.of(problem(1, 1300), problem(2, 1310), problem(3, 1290)));

        @Test
        void drawsTheCandidateAtTheRandomIndex() {
            assertThat(AdaptiveSelectionPolicy.pick(pool, new FixedIndexRandom(2)).id()).isEqualTo(3L);
            assertThat(AdaptiveSelectionPolicy.pick(pool, new FixedIndexRandom(0)).id()).isEqualTo(1L);
        }

        @Test
        void consecutiveDrawsDoNotAlwaysReturnTheSameProblem() {
            Random random = new Random(18);
            Set<Long> drawn = new HashSet<>();
            for (int i = 0; i < 30; i++) {
                drawn.add(AdaptiveSelectionPolicy.pick(pool, random).id());
            }

            assertThat(drawn).containsExactlyInAnyOrder(1L, 2L, 3L);
        }
    }

    @Nested
    class CandidatePoolRecord {

        @Test
        void rejectsAnEmptyPool() {
            assertThatThrownBy(() -> new CandidatePool(100, List.of()))
                    .isInstanceOf(IllegalArgumentException.class);
        }

        @Test
        void isImmutable() {
            List<ProblemCandidate> source = new ArrayList<>(List.of(problem(1, 1300)));
            CandidatePool pool = new CandidatePool(100, source);
            source.add(problem(2, 1310));

            assertThat(pool.candidates()).hasSize(1);
            assertThatThrownBy(() -> pool.candidates().add(problem(3, 1290)))
                    .isInstanceOf(UnsupportedOperationException.class);
        }
    }

    @Test
    void constantsMatchTheSpecification() {
        assertThat(AdaptiveSelectionPolicy.RECENT_MATCHES_PER_PLAYER).isEqualTo(10);
        assertThat(AdaptiveSelectionPolicy.initialHalfWidth()).isEqualTo(100);
        assertThat(AdaptiveSelectionPolicy.widestHalfWidth()).isEqualTo(800);
        assertThat(AdaptiveSelectionPolicy.WINDOW_HALF_WIDTHS).isSorted().doesNotHaveDuplicates();
        assertThat(AdaptiveSelectionPolicy.MIN_POOL_SIZE).isEqualTo(3);
    }
}
