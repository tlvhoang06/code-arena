package com.codearena.modules.match.selector;

import com.codearena.modules.match.queue.port.ProblemSelectorPort;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.selector.AdaptiveSelectionPolicy.CandidatePool;
import com.codearena.modules.match.selector.port.ProblemCandidate;
import com.codearena.modules.match.selector.port.ProblemCatalog;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Random;
import java.util.Set;
import java.util.random.RandomGenerator;

/**
 * Adaptive Problem Selection (Task #18 · FR-11, PR-05): chooses the problem of a 1vs1 match from the two
 * players' ELO and their recent history. The rules themselves live in {@link AdaptiveSelectionPolicy};
 * this class only gathers their inputs:
 * <ol>
 *   <li>problem ids of the 10 most recent started matches of each player ({@code matches}, own module);</li>
 *   <li>PUBLISHED problems inside the <b>widest</b> window around the target, in one query
 *       ({@link ProblemCatalog}). The narrower windows are subsets of it, so the widening is done in memory
 *       instead of one round trip per step.</li>
 * </ol>
 *
 * <p>When no eligible problem exists, the result is empty and a warning is logged; the caller decides
 * (the queue still creates the match and the problem is chosen again when it starts). It runs inside the
 * caller's transaction and only reads, so it adds no lock.
 *
 * <p>Thread-safety: the bean is stateless apart from its {@link Random}, whose methods are thread-safe, so
 * the queue scheduler and HTTP threads (ready check, private room start) may call it concurrently.
 */
@Service
public class AdaptiveProblemSelector implements ProblemSelectorPort {

    private static final Logger log = LoggerFactory.getLogger(AdaptiveProblemSelector.class);

    private final MatchRepository matchRepository;
    private final ProblemCatalog problemCatalog;
    private final RandomGenerator random;

    @Autowired
    public AdaptiveProblemSelector(MatchRepository matchRepository, ProblemCatalog problemCatalog) {
        this(matchRepository, problemCatalog, new Random());
    }

    AdaptiveProblemSelector(MatchRepository matchRepository, ProblemCatalog problemCatalog, RandomGenerator random) {
        this.matchRepository = matchRepository;
        this.problemCatalog = problemCatalog;
        this.random = random;
    }

    @Override
    public Optional<Long> selectProblem(long playerAId, int playerAElo, long playerBId, int playerBElo) {
        int target = AdaptiveSelectionPolicy.targetElo(playerAElo, playerBElo);
        Set<Long> excluded = recentProblemsOf(playerAId, playerBId);

        int widest = AdaptiveSelectionPolicy.widestHalfWidth();
        List<ProblemCandidate> published = problemCatalog.findPublishedInEloRange(target - widest, target + widest);

        Optional<CandidatePool> pool = AdaptiveSelectionPolicy.choosePool(target, published, excluded);
        if (pool.isEmpty()) {
            log.warn("No eligible problem for players {} and {}: target ELO {} ±{}, {} PUBLISHED in range, "
                            + "{} excluded by their recent matches",
                    playerAId, playerBId, target, widest, published.size(), excluded.size());
            return Optional.empty();
        }
        if (pool.get().widened()) {
            log.info("Problem window widened to ±{} around ELO {} for players {} and {} ({} candidates)",
                    pool.get().halfWidth(), target, playerAId, playerBId, pool.get().candidates().size());
        }
        return Optional.of(AdaptiveSelectionPolicy.pick(pool.get(), random).id());
    }

    /** Union of the problems of the recent started matches of both players. */
    private Set<Long> recentProblemsOf(long playerAId, long playerBId) {
        Set<Long> excluded = new HashSet<>();
        for (long playerId : new long[]{playerAId, playerBId}) {
            matchRepository.findProblemIdsOfRecentStartedMatches(
                            playerId, AdaptiveSelectionPolicy.RECENT_MATCHES_PER_PLAYER)
                    .stream()
                    .filter(Objects::nonNull)
                    .forEach(excluded::add);
        }
        return excluded;
    }
}
