package com.codearena.modules.match.selector;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.selector.adapter.JdbcProblemCatalog;
import com.codearena.modules.match.selector.port.ProblemCandidate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Runs the selection queries against the real {@code V2__init_core_schema.sql} + seed data (Flyway on H2
 * in PostgreSQL mode, Hibernate {@code ddl-auto=validate}): the native "recent matches" query of
 * {@link MatchRepository}, {@link JdbcProblemCatalog}, and {@link AdaptiveProblemSelector} end to end.
 */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:match_selector_persistence;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.flyway.enabled=true",
        "spring.flyway.locations=classpath:db/migration,classpath:db/seed",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({JdbcProblemCatalog.class, AdaptiveProblemSelector.class})
class AdaptiveSelectionPersistenceTest {

    private static final Instant T0 = Instant.parse("2026-11-01T00:00:00Z");

    @Autowired
    private MatchRepository matchRepository;
    @Autowired
    private JdbcProblemCatalog problemCatalog;
    @Autowired
    private AdaptiveProblemSelector selector;
    @Autowired
    private JdbcTemplate jdbc;

    private long userId(String username) {
        Long id = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);
        assertThat(id).isNotNull();
        return id;
    }

    private List<Long> allProblemIds() {
        return jdbc.queryForList("SELECT id FROM problems ORDER BY id", Long.class);
    }

    private List<Long> publishedProblemIds() {
        return jdbc.queryForList("SELECT id FROM problems WHERE status = 'PUBLISHED' ORDER BY id", Long.class);
    }

    /** A FINISHED match created {@code minute} minutes after T0, started 10s after creation. */
    private Match startedMatch(long playerA, long playerB, Long problemId, int minute) {
        Instant createdAt = T0.plusSeconds(60L * minute);
        Match match = Match.soloRankedReadyCheck(playerA, 1200, playerB, 1240, problemId, createdAt,
                createdAt.plusSeconds(15));
        match.setStatus(MatchStatus.FINISHED);
        match.setStartedAt(createdAt.plusSeconds(10));
        match.setEndedAt(createdAt.plusSeconds(600));
        return matchRepository.saveAndFlush(match);
    }

    /** A match cancelled at the Ready Check: its problem was never revealed. */
    private Match cancelledBeforeStart(long playerA, long playerB, Long problemId, int minute) {
        Instant createdAt = T0.plusSeconds(60L * minute);
        Match match = Match.soloRankedReadyCheck(playerA, 1200, playerB, 1240, problemId, createdAt,
                createdAt.plusSeconds(15));
        match.setStatus(MatchStatus.CANCELLED);
        return matchRepository.saveAndFlush(match);
    }

    @Test
    void recentProblemsAreTheTenNewestStartedMatchesOnEitherSide() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        long proCoder = userId("pro_coder");
        List<Long> problems = allProblemIds();
        assertThat(problems).hasSizeGreaterThanOrEqualTo(13);

        // 11 started matches of coder_a, alternately as player A and player B; minute i uses problems[i].
        for (int i = 0; i < 11; i++) {
            long opponent = i % 2 == 0 ? coderB : proCoder;
            if (i % 2 == 0) {
                startedMatch(coderA, opponent, problems.get(i), i);
            } else {
                startedMatch(opponent, coderA, problems.get(i), i);
            }
        }
        cancelledBeforeStart(coderA, coderB, problems.get(11), 20);  // newest, but never started
        startedMatch(coderB, proCoder, problems.get(12), 21);        // newest started, but without coder_a

        List<Long> recent = matchRepository.findProblemIdsOfRecentStartedMatches(coderA, 10);

        List<Long> expected = new ArrayList<>();
        for (int i = 10; i >= 1; i--) {   // newest first; problems[0] (oldest) falls out of the window
            expected.add(problems.get(i));
        }
        assertThat(recent).containsExactlyElementsOf(expected);
    }

    @Test
    void recentProblemsKeepStartedMatchesWithoutProblemInTheWindow() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        Long problemId = allProblemIds().get(0);
        startedMatch(coderA, coderB, problemId, 1);
        startedMatch(coderB, coderA, null, 2);

        assertThat(matchRepository.findProblemIdsOfRecentStartedMatches(coderA, 10))
                .containsExactly(null, problemId);
        assertThat(matchRepository.findProblemIdsOfRecentStartedMatches(coderA, 1)).containsExactly((Long) null);
        assertThat(matchRepository.findProblemIdsOfRecentStartedMatches(userId("admin_1"), 10)).isEmpty();
    }

    @Test
    void catalogReturnsOnlyPublishedProblemsInsideTheInclusiveRange() {
        List<ProblemCandidate> all = problemCatalog.findPublishedInEloRange(0, 5000);
        assertThat(all).extracting(ProblemCandidate::id).containsExactlyInAnyOrderElementsOf(publishedProblemIds());

        int nonPublishedElo = jdbc.queryForObject(
                "SELECT MIN(elo_difficulty) FROM problems WHERE status <> 'PUBLISHED'", Integer.class);
        Set<Long> nonPublished = Set.copyOf(jdbc.queryForList(
                "SELECT id FROM problems WHERE status <> 'PUBLISHED'", Long.class));
        assertThat(problemCatalog.findPublishedInEloRange(nonPublishedElo - 200, nonPublishedElo + 200))
                .extracting(ProblemCandidate::id)
                .doesNotContainAnyElementsOf(nonPublished);

        ProblemCandidate any = all.get(0);
        assertThat(problemCatalog.findPublishedInEloRange(any.eloDifficulty(), any.eloDifficulty()))
                .contains(any)
                .allSatisfy(candidate -> assertThat(candidate.eloDifficulty()).isEqualTo(any.eloDifficulty()));
        assertThat(problemCatalog.findPublishedInEloRange(1300, 1200)).isEmpty();
    }

    @Test
    void selectorNeverPicksAProblemOfEitherPlayersRecentMatches() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        long proCoder = userId("pro_coder");
        // coder_a (1200) and coder_b (1240) → target 1220. Make every PUBLISHED problem within ±200 recent.
        List<ProblemCandidate> near = problemCatalog.findPublishedInEloRange(1020, 1420);
        assertThat(near).isNotEmpty();
        int minute = 0;
        for (ProblemCandidate candidate : near) {
            long player = minute % 2 == 0 ? coderA : coderB;
            startedMatch(player, proCoder, candidate.id(), minute++);
        }
        Set<Long> recent = near.stream().map(ProblemCandidate::id).collect(Collectors.toSet());

        for (int i = 0; i < 20; i++) {
            Long chosen = selector.selectProblem(coderA, 1200, coderB, 1240).orElseThrow();

            assertThat(recent).doesNotContain(chosen);
            assertThat(publishedProblemIds()).contains(chosen);
            int elo = jdbc.queryForObject("SELECT elo_difficulty FROM problems WHERE id = ?", Integer.class, chosen);
            assertThat(Math.abs(elo - 1220)).isLessThanOrEqualTo(800);
        }
    }

    @Test
    void selectorFindsNothingWhenAllPublishedProblemsWereRecentlyPlayed() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        long proCoder = userId("pro_coder");
        List<Long> published = publishedProblemIds();
        assertThat(published).hasSizeBetween(11, 20);   // seed: fits in 10 + 10 recent matches
        for (int i = 0; i < published.size(); i++) {
            long player = i < 10 ? coderA : coderB;
            startedMatch(player, proCoder, published.get(i), i);
        }

        assertThat(selector.selectProblem(coderA, 1200, coderB, 1240)).isEmpty();
    }

    @Test
    void cancelledMatchesDoNotExcludeTheirProblem() {
        long coderA = userId("coder_a");
        long coderB = userId("coder_b");
        long proCoder = userId("pro_coder");
        List<Long> published = publishedProblemIds();
        // Every published problem but the last one is recent; the last one was only seen in a cancelled match.
        for (int i = 0; i < published.size() - 1; i++) {
            long player = i < 10 ? coderA : coderB;
            startedMatch(player, proCoder, published.get(i), i);
        }
        Long onlyCancelled = published.get(published.size() - 1);
        cancelledBeforeStart(coderA, coderB, onlyCancelled, 100);

        assertThat(selector.selectProblem(coderA, 1200, coderB, 1240)).contains(onlyCancelled);
    }
}
