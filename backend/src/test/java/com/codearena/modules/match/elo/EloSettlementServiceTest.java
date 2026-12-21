package com.codearena.modules.match.elo;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.elo.port.PlayerRatingStore;
import com.codearena.modules.match.elo.port.PlayerRatingStore.GameResult;
import com.codearena.modules.match.elo.port.PlayerRatingStore.PlayerRatings;
import com.codearena.modules.match.engine.port.EloSettlementPort.EloSettlement;
import com.codearena.modules.match.engine.port.EloSettlementPort.PlayerEloChange;
import com.codearena.modules.match.entity.EloHistory;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.repository.EloHistoryRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/**
 * ELO settlement of one finished match (Task #20): what is written, in which order, and the idempotency
 * layers behind the finalizer's status check (NFR-06, TC-05). Player A = 1 (ELO 1350), player B = 2 (1280).
 */
@ExtendWith(MockitoExtension.class)
class EloSettlementServiceTest {

    private static final long MATCH_ID = 42L;
    private static final long PLAYER_A = 1L;
    private static final long PLAYER_B = 2L;
    private static final Instant STARTED = Instant.parse("2026-11-30T05:22:00Z");
    private static final Instant ENDED = Instant.parse("2026-11-30T05:52:00Z");

    @Mock
    private PlayerRatingStore ratingStore;
    @Mock
    private EloHistoryRepository eloHistoryRepository;

    private EloSettlementService service() {
        return new EloSettlementService(ratingStore, eloHistoryRepository);
    }

    private static Match finishedMatch(MatchOutcome outcome) {
        Match match = Match.soloRankedReadyCheck(PLAYER_A, 1350, PLAYER_B, 1280, 5L, STARTED.minusSeconds(10),
                STARTED.plusSeconds(5));
        match.setId(MATCH_ID);
        match.markReady(PLAYER_A);
        match.markReady(PLAYER_B);
        match.start(5L, STARTED);
        match.finish(outcome, ENDED);
        return match;
    }

    @Test
    void winnerAndLoserGetTheContractExampleInOneUnitOfWork() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);
        when(eloHistoryRepository.existsByMatchId(MATCH_ID)).thenReturn(false);
        when(ratingStore.lockRatings(PLAYER_A, PLAYER_B)).thenReturn(new PlayerRatings(1350, 1280));

        EloSettlement settlement = service().settle(match);

        assertThat(settlement).isEqualTo(new EloSettlement(
                new PlayerEloChange(1350, 1363, 13), new PlayerEloChange(1280, 1267, -13)));
        // Lock users first, then update them, then the audit rows.
        InOrder order = inOrder(ratingStore, eloHistoryRepository);
        order.verify(ratingStore).lockRatings(PLAYER_A, PLAYER_B);
        order.verify(ratingStore).applyResult(PLAYER_A, 1363, GameResult.WIN, ENDED);
        order.verify(ratingStore).applyResult(PLAYER_B, 1267, GameResult.LOSS, ENDED);
        order.verify(eloHistoryRepository).saveAllAndFlush(anyList());

        assertThat(match.isEloApplied()).isTrue();
        assertThat(match.getPlayerAEloAfter()).isEqualTo(1363);
        assertThat(match.getPlayerBEloAfter()).isEqualTo(1267);
    }

    @Test
    @SuppressWarnings("unchecked")
    void writesOneHistoryRowPerPlayerStampedWithTheEndOfTheMatch() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);
        when(ratingStore.lockRatings(PLAYER_A, PLAYER_B)).thenReturn(new PlayerRatings(1350, 1280));

        service().settle(match);

        ArgumentCaptor<List<EloHistory>> rows = ArgumentCaptor.forClass(List.class);
        verify(eloHistoryRepository).saveAllAndFlush(rows.capture());
        assertThat(rows.getValue()).hasSize(2);
        assertThat(rows.getValue())
                .extracting(EloHistory::getUserId, EloHistory::getMatchId, EloHistory::getEloBefore,
                        EloHistory::getEloAfter, EloHistory::getEloDelta, EloHistory::getCreatedAt)
                .containsExactly(
                        tuple(PLAYER_A, MATCH_ID, 1350, 1363, 13, ENDED),
                        tuple(PLAYER_B, MATCH_ID, 1280, 1267, -13, ENDED));
    }

    @Test
    void drawCountsAsADrawForBoth() {
        Match match = finishedMatch(MatchOutcome.DRAW);
        when(ratingStore.lockRatings(PLAYER_A, PLAYER_B)).thenReturn(new PlayerRatings(1350, 1280));

        EloSettlement settlement = service().settle(match);

        assertThat(settlement.playerA().eloDelta()).isEqualTo(-3);
        assertThat(settlement.playerB().eloDelta()).isEqualTo(3);
        verify(ratingStore).applyResult(PLAYER_A, 1347, GameResult.DRAW, ENDED);
        verify(ratingStore).applyResult(PLAYER_B, 1283, GameResult.DRAW, ENDED);
    }

    @Test
    void forfeitIsALossForThePlayerWhoForfeits() {
        Match match = finishedMatch(MatchOutcome.FORFEIT_A);
        when(ratingStore.lockRatings(PLAYER_A, PLAYER_B)).thenReturn(new PlayerRatings(1350, 1280));

        EloSettlement settlement = service().settle(match);

        assertThat(settlement.playerA().eloDelta()).isEqualTo(-19);
        assertThat(settlement.playerB().eloDelta()).isEqualTo(19);
        verify(ratingStore).applyResult(PLAYER_A, 1331, GameResult.LOSS, ENDED);
        verify(ratingStore).applyResult(PLAYER_B, 1299, GameResult.WIN, ENDED);
    }

    @Test
    void computesFromTheRatingsStoredNowNotFromTheSnapshotOfTheMatch() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);        // snapshot 1350 / 1280
        when(ratingStore.lockRatings(PLAYER_A, PLAYER_B)).thenReturn(new PlayerRatings(1200, 1200));

        EloSettlement settlement = service().settle(match);

        assertThat(settlement.playerA()).isEqualTo(new PlayerEloChange(1200, 1216, 16));
        assertThat(settlement.playerB()).isEqualTo(new PlayerEloChange(1200, 1184, -16));
    }

    @Test
    void unrankedMatchNeverChangesElo() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);
        ReflectionTestUtils.setField(match, "ranked", false);

        assertThat(service().settle(match)).isNull();

        verifyNoInteractions(ratingStore, eloHistoryRepository);
        assertThat(match.isEloApplied()).isFalse();
        assertThat(match.getPlayerAEloAfter()).isNull();
    }

    @Test
    void refusesAMatchThatIsNotFinished() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);
        match.setStatus(MatchStatus.IN_PROGRESS);

        assertThatThrownBy(() -> service().settle(match)).isInstanceOf(IllegalStateException.class);
        verifyNoInteractions(ratingStore, eloHistoryRepository);
    }

    @Test
    void eloAppliedFlagStopsASecondSettlement() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);
        match.setEloApplied(true);

        assertThatThrownBy(() -> service().settle(match))
                .isInstanceOf(ApiException.class)
                .hasMessage(MatchExceptions.ALREADY_COMPLETED);
        verifyNoInteractions(ratingStore);
        verify(eloHistoryRepository, never()).saveAllAndFlush(anyList());
    }

    @Test
    void existingHistoryRowsStopASecondSettlement() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);
        when(eloHistoryRepository.existsByMatchId(MATCH_ID)).thenReturn(true);

        assertThatThrownBy(() -> service().settle(match))
                .isInstanceOf(ApiException.class)
                .hasMessage(MatchExceptions.ALREADY_COMPLETED);
        verifyNoInteractions(ratingStore);
        assertThat(match.isEloApplied()).isFalse();
    }

    @Test
    void uniqueConstraintOfEloHistoryIsTheLastLineOfDefence() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);
        when(ratingStore.lockRatings(PLAYER_A, PLAYER_B)).thenReturn(new PlayerRatings(1350, 1280));
        when(eloHistoryRepository.saveAllAndFlush(anyList()))
                .thenThrow(new DataIntegrityViolationException("uq_elo_history_user_match"));

        assertThatThrownBy(() -> service().settle(match))
                .isInstanceOf(ApiException.class)
                .hasMessage(MatchExceptions.ALREADY_COMPLETED);
        // The transaction is rolled back by the exception; the match is not marked either.
        assertThat(match.isEloApplied()).isFalse();
    }

    @Test
    void aMissingPlayerAbortsTheSettlement() {
        Match match = finishedMatch(MatchOutcome.PLAYER_A_WIN);
        when(ratingStore.lockRatings(PLAYER_A, PLAYER_B)).thenThrow(new IllegalStateException("Player 2 not found"));

        assertThatThrownBy(() -> service().settle(match)).isInstanceOf(IllegalStateException.class);
        verify(ratingStore, never()).applyResult(anyLong(), anyInt(), any(), any());
        assertThat(match.isEloApplied()).isFalse();
    }
}
