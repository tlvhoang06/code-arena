package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.MatchmakingQueueEntry;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Pure (side-effect free) ELO window rules of the queue (FR-07, PR-03, TC-03).
 *
 * <ul>
 *   <li>Tolerance of a player: {@code T(u) = 100 + 50 * floor(waitedSeconds(u) / 15)}.</li>
 *   <li>Two players A ≠ B may be paired when {@code |ELO_A - ELO_B| <= min(T(A), T(B))}, i.e. each
 *       one is inside the other's window ("window of both players").</li>
 *   <li>Pairing order is FIFO: the longest-waiting player is served first and takes the compatible
 *       partner with the smallest ELO gap (ties → the partner who waited longer).</li>
 * </ul>
 */
public final class EloPairingPolicy {

    public static final int INITIAL_TOLERANCE = 100;
    public static final int TOLERANCE_STEP = 50;
    public static final long STEP_SECONDS = 15;
    public static final Duration MAX_WAIT = Duration.ofMinutes(3);

    private EloPairingPolicy() {
    }

    public static long waitedSeconds(Instant joinedAt, Instant now) {
        return Math.max(0, Duration.between(joinedAt, now).getSeconds());
    }

    public static int toleranceFor(long waitedSeconds) {
        long steps = Math.max(0, waitedSeconds) / STEP_SECONDS;
        return Math.toIntExact(INITIAL_TOLERANCE + TOLERANCE_STEP * steps);
    }

    public static int toleranceAt(Instant joinedAt, Instant now) {
        return toleranceFor(waitedSeconds(joinedAt, now));
    }

    public static boolean canPair(MatchmakingQueueEntry a, MatchmakingQueueEntry b, Instant now) {
        if (a.getUserId().equals(b.getUserId())) {
            return false;
        }
        int eloGap = Math.abs(a.getEloRating() - b.getEloRating());
        int window = Math.min(toleranceAt(a.getJoinedAt(), now), toleranceAt(b.getJoinedAt(), now));
        return eloGap <= window;
    }

    /**
     * Greedy FIFO pairing.
     *
     * @param candidates SEARCHING entries ordered by {@code joined_at ASC}
     * @return disjoint pairs; {@code first} always joined before {@code second}
     */
    public static List<Pair> pairUp(List<MatchmakingQueueEntry> candidates, Instant now) {
        int size = candidates.size();
        boolean[] taken = new boolean[size];
        List<Pair> pairs = new ArrayList<>();
        for (int i = 0; i < size; i++) {
            if (taken[i]) {
                continue;
            }
            MatchmakingQueueEntry anchor = candidates.get(i);
            int best = -1;
            int bestGap = Integer.MAX_VALUE;
            for (int j = i + 1; j < size; j++) {
                MatchmakingQueueEntry other = candidates.get(j);
                if (taken[j] || !canPair(anchor, other, now)) {
                    continue;
                }
                int gap = Math.abs(anchor.getEloRating() - other.getEloRating());
                if (gap < bestGap) {
                    best = j;
                    bestGap = gap;
                }
            }
            if (best >= 0) {
                taken[i] = true;
                taken[best] = true;
                pairs.add(new Pair(anchor, candidates.get(best)));
            }
        }
        return pairs;
    }

    public record Pair(MatchmakingQueueEntry first, MatchmakingQueueEntry second) {
    }
}
