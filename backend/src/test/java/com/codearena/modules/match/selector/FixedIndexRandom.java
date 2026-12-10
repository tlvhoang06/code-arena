package com.codearena.modules.match.selector;

import java.util.random.RandomGenerator;

/**
 * Deterministic {@link RandomGenerator} for tests: every bounded draw returns the same index (clamped to
 * the bound), so a test can say exactly which candidate is picked.
 */
final class FixedIndexRandom implements RandomGenerator {

    private final int index;

    FixedIndexRandom(int index) {
        this.index = index;
    }

    @Override
    public int nextInt(int bound) {
        return Math.min(index, bound - 1);
    }

    @Override
    public long nextLong() {
        return index;
    }
}
