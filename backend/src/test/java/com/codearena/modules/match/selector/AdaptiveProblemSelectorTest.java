package com.codearena.modules.match.selector;

import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.selector.port.ProblemCandidate;
import com.codearena.modules.match.selector.port.ProblemCatalog;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Random;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AdaptiveProblemSelectorTest {

    private static final long PLAYER_A = 1L;
    private static final long PLAYER_B = 2L;

    @Mock
    private MatchRepository matchRepository;
    @Mock
    private ProblemCatalog problemCatalog;

    private AdaptiveProblemSelector selectorPicking(int index) {
        return new AdaptiveProblemSelector(matchRepository, problemCatalog, new FixedIndexRandom(index));
    }

    private void recentProblems(long playerId, Long... problemIds) {
        when(matchRepository.findProblemIdsOfRecentStartedMatches(playerId, 10)).thenReturn(Arrays.asList(problemIds));
    }

    @Test
    void readsTenRecentMatchesOfEachPlayerAndTheWidestWindowAroundTheAverageElo() {
        recentProblems(PLAYER_A);
        recentProblems(PLAYER_B);
        // ELO 1350 vs 1280 → target 1315, widest window ±800.
        when(problemCatalog.findPublishedInEloRange(515, 2115)).thenReturn(List.of(
                new ProblemCandidate(5, 1300), new ProblemCandidate(6, 1320), new ProblemCandidate(7, 1350)));

        Optional<Long> problemId = selectorPicking(1).selectProblem(PLAYER_A, 1350, PLAYER_B, 1280);

        assertThat(problemId).contains(6L);
        verify(matchRepository).findProblemIdsOfRecentStartedMatches(PLAYER_A, 10);
        verify(matchRepository).findProblemIdsOfRecentStartedMatches(PLAYER_B, 10);
        verify(problemCatalog).findPublishedInEloRange(515, 2115);
    }

    @Test
    void excludesTheRecentProblemsOfBothPlayers() {
        recentProblems(PLAYER_A, 5L, null);   // a started match without problem is ignored
        recentProblems(PLAYER_B, 6L);
        when(problemCatalog.findPublishedInEloRange(400, 2000)).thenReturn(List.of(
                new ProblemCandidate(5, 1200), new ProblemCandidate(6, 1210),
                new ProblemCandidate(7, 1190), new ProblemCandidate(8, 1350), new ProblemCandidate(9, 1050)));

        Set<Long> drawn = new HashSet<>();
        for (int index = 0; index < 3; index++) {
            drawn.add(selectorPicking(index).selectProblem(PLAYER_A, 1200, PLAYER_B, 1200).orElseThrow());
        }

        // ±100 only holds problem 7 once 5 and 6 are excluded → widened to ±200: {7, 8, 9}.
        assertThat(drawn).containsExactlyInAnyOrder(7L, 8L, 9L);
    }

    @Test
    void returnsEmptyWhenEveryProblemInRangeWasPlayedRecently() {
        recentProblems(PLAYER_A, 5L);
        recentProblems(PLAYER_B, 6L);
        when(problemCatalog.findPublishedInEloRange(400, 2000)).thenReturn(List.of(
                new ProblemCandidate(5, 1200), new ProblemCandidate(6, 1500)));

        assertThat(selectorPicking(0).selectProblem(PLAYER_A, 1200, PLAYER_B, 1200)).isEmpty();
    }

    @Test
    void returnsEmptyWhenNoProblemIsPublishedInRange() {
        recentProblems(PLAYER_A);
        recentProblems(PLAYER_B);
        when(problemCatalog.findPublishedInEloRange(1200, 2800)).thenReturn(List.of());

        assertThat(selectorPicking(0).selectProblem(PLAYER_A, 2000, PLAYER_B, 2000)).isEmpty();
    }

    @Test
    void usesASmallPoolAfterTheLastWideningInsteadOfFailing() {
        recentProblems(PLAYER_A);
        recentProblems(PLAYER_B);
        when(problemCatalog.findPublishedInEloRange(1200, 2800)).thenReturn(List.of(new ProblemCandidate(17, 2000)));

        assertThat(selectorPicking(0).selectProblem(PLAYER_A, 2000, PLAYER_B, 2000)).contains(17L);
    }

    @Test
    void consecutiveMatchesWithTheSameInputsDoNotAlwaysGetTheSameProblem() {
        recentProblems(PLAYER_A);
        recentProblems(PLAYER_B);
        when(problemCatalog.findPublishedInEloRange(400, 2000)).thenReturn(List.of(
                new ProblemCandidate(5, 1200), new ProblemCandidate(6, 1250), new ProblemCandidate(7, 1150)));
        AdaptiveProblemSelector selector = new AdaptiveProblemSelector(matchRepository, problemCatalog, new Random(18));

        Set<Long> drawn = new HashSet<>();
        for (int i = 0; i < 30; i++) {
            drawn.add(selector.selectProblem(PLAYER_A, 1200, PLAYER_B, 1200).orElseThrow());
        }

        assertThat(drawn).containsExactlyInAnyOrder(5L, 6L, 7L);
    }

    @Test
    void springConstructorUsesARealRandomSource() {
        recentProblems(PLAYER_A);
        recentProblems(PLAYER_B);
        when(problemCatalog.findPublishedInEloRange(400, 2000)).thenReturn(List.of(new ProblemCandidate(5, 1200)));

        assertThat(new AdaptiveProblemSelector(matchRepository, problemCatalog)
                .selectProblem(PLAYER_A, 1200, PLAYER_B, 1200)).contains(5L);
    }
}
