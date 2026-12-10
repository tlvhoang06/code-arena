package com.codearena.modules.match.selector;

import com.codearena.modules.match.selector.port.ProblemCandidate;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.random.RandomGenerator;

/**
 * Pure (side-effect free) rules of Adaptive Problem Selection (FR-11, PR-05).
 *
 * <ol>
 *   <li><b>Target difficulty:</b> {@code target = floor((ELO_A + ELO_B) / 2)}.</li>
 *   <li><b>Exclusion:</b> a problem used in one of the {@value #RECENT_MATCHES_PER_PLAYER} most recent
 *       <i>started</i> matches of either player (any mode) is never eligible, at any step. A match that was
 *       cancelled before it started never revealed its problem, so it does not count.</li>
 *   <li><b>Bounded widening:</b> the ELO window around the target is tried with the half-widths of
 *       {@link #WINDOW_HALF_WIDTHS} in order ({@code ±100} then 3 widenings up to {@code ±800}). The first
 *       window holding at least {@value #MIN_POOL_SIZE} eligible problems is used. If even the widest window
 *       holds fewer, whatever it holds is used; if it holds none, there is <b>no</b> problem to give
 *       (the caller decides what to do) — excluded problems are never used as a last resort.</li>
 *   <li><b>Controlled randomness:</b> the problem is drawn uniformly at random inside the chosen window,
 *       so the difficulty stays close to the target while two consecutive matches with the same average
 *       ELO do not always get the same problem. Requiring {@value #MIN_POOL_SIZE} candidates before stopping
 *       the widening keeps that draw meaningful.</li>
 * </ol>
 */
public final class AdaptiveSelectionPolicy {

    /** How many recent started matches of <b>each</b> player exclude their problem. */
    public static final int RECENT_MATCHES_PER_PLAYER = 10;

    /** Half-widths of the ELO window around the target, tried in order: initial window + 3 widenings. */
    public static final List<Integer> WINDOW_HALF_WIDTHS = List.of(100, 200, 400, 800);

    /** Smallest pool that stops the widening, so the random draw has a real choice. */
    public static final int MIN_POOL_SIZE = 3;

    private AdaptiveSelectionPolicy() {
    }

    public static int targetElo(int playerAElo, int playerBElo) {
        return Math.floorDiv(playerAElo + playerBElo, 2);
    }

    public static int initialHalfWidth() {
        return WINDOW_HALF_WIDTHS.get(0);
    }

    public static int widestHalfWidth() {
        return WINDOW_HALF_WIDTHS.get(WINDOW_HALF_WIDTHS.size() - 1);
    }

    /**
     * Finds the narrowest window (of {@link #WINDOW_HALF_WIDTHS}) holding enough eligible problems.
     *
     * @param target    target difficulty, see {@link #targetElo(int, int)}
     * @param published PUBLISHED problems; any outside the widest window are ignored
     * @param excluded  ids of problems that must never be chosen
     * @return the pool to draw from, or empty when no eligible problem lies within the widest window
     */
    public static Optional<CandidatePool> choosePool(
            int target,
            Collection<ProblemCandidate> published,
            Set<Long> excluded
    ) {
        Objects.requireNonNull(published, "published");
        Objects.requireNonNull(excluded, "excluded");
        // Sorted by id so the same input always yields the same pool order (reproducible draws in tests).
        List<ProblemCandidate> eligible = published.stream()
                .filter(candidate -> !excluded.contains(candidate.id()))
                .sorted(Comparator.comparingLong(ProblemCandidate::id))
                .toList();

        List<ProblemCandidate> pool = List.of();
        for (int halfWidth : WINDOW_HALF_WIDTHS) {
            pool = withinWindow(eligible, target, halfWidth);
            if (pool.size() >= MIN_POOL_SIZE) {
                return Optional.of(new CandidatePool(halfWidth, pool));
            }
        }
        // Widening limit reached: settle for the (smaller) widest pool, never for an excluded problem.
        return pool.isEmpty() ? Optional.empty() : Optional.of(new CandidatePool(widestHalfWidth(), pool));
    }

    /** Uniform draw inside the pool. */
    public static ProblemCandidate pick(CandidatePool pool, RandomGenerator random) {
        List<ProblemCandidate> candidates = pool.candidates();
        return candidates.get(random.nextInt(candidates.size()));
    }

    private static List<ProblemCandidate> withinWindow(List<ProblemCandidate> eligible, int target, int halfWidth) {
        return eligible.stream()
                .filter(candidate -> Math.abs(candidate.eloDifficulty() - target) <= halfWidth)
                .toList();
    }

    /**
     * Problems to draw from and the half-width of the window that produced them.
     *
     * @param halfWidth  {@code ±} ELO around the target that was finally used
     * @param candidates eligible problems inside that window, never empty
     */
    public record CandidatePool(int halfWidth, List<ProblemCandidate> candidates) {

        public CandidatePool {
            candidates = List.copyOf(candidates);
            if (candidates.isEmpty()) {
                throw new IllegalArgumentException("A candidate pool cannot be empty");
            }
        }

        public boolean widened() {
            return halfWidth > initialHalfWidth();
        }
    }
}
