package com.codearena.modules.match.turnbased;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.entity.MatchTurnStatus;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchTurnRepository;
import com.codearena.modules.match.turnbased.dto.MatchTurnView;
import com.codearena.modules.match.turnbased.dto.MatchTurnsResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static com.codearena.modules.match.turnbased.TurnTestData.MATCH_ID;
import static com.codearena.modules.match.turnbased.TurnTestData.OUTSIDER;
import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_A;
import static com.codearena.modules.match.turnbased.TurnTestData.PLAYER_B;
import static com.codearena.modules.match.turnbased.TurnTestData.START;
import static com.codearena.modules.match.turnbased.TurnTestData.skippedTurn;
import static com.codearena.modules.match.turnbased.TurnTestData.submittedTurn;
import static com.codearena.modules.match.turnbased.TurnTestData.turn;
import static com.codearena.modules.match.turnbased.TurnTestData.turnBasedMatch;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** {@code GET /api/matches/{id}/turns} (api-contract 7.4.1): guards and the derived fields. */
@ExtendWith(MockitoExtension.class)
class TurnQueryServiceTest {

    private static final Instant T2 = Instant.parse("2026-11-30T05:18:30Z");
    private static final Instant T3 = Instant.parse("2026-11-30T05:28:30Z");

    @Mock
    private MatchRepository matchRepository;
    @Mock
    private MatchTurnRepository turnRepository;

    private TurnQueryService service;

    @BeforeEach
    void setUp() {
        service = new TurnQueryService(matchRepository, turnRepository);
    }

    private static void assertApiError(Throwable thrown, HttpStatus status, String message) {
        assertThat(thrown).isInstanceOf(ApiException.class);
        assertThat(((ApiException) thrown).getStatus()).isEqualTo(status);
        assertThat(thrown).hasMessage(message);
    }

    /** Turns of the contract example: 1 (B) SUBMITTED, 2 (A) SKIPPED, 3 (B) ACTIVE. */
    private static List<MatchTurn> contractTurns() {
        return List.of(submittedTurn(1, PLAYER_B, START, T2), skippedTurn(2, PLAYER_A, T2), turn(3, PLAYER_B, T3));
    }

    @Test
    void returnsTheContractExampleToAPlayer() {
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(turnBasedMatch()));
        List<MatchTurn> turns = contractTurns();
        when(turnRepository.findByMatchIdOrderByTurnNumberAsc(MATCH_ID)).thenReturn(turns);

        MatchTurnsResponse response = service.getTurns(MATCH_ID, PLAYER_A, false);

        assertThat(response).isEqualTo(new MatchTurnsResponse(MATCH_ID, MatchMode.TURN_BASED, PLAYER_A, PLAYER_B,
                3, PLAYER_B, Instant.parse("2026-11-30T05:38:30Z"), 1, 0,
                turns.stream().map(MatchTurnView::of).toList()));
        assertThat(response.turns()).extracting(MatchTurnView::status).containsExactly(
                MatchTurnStatus.SUBMITTED, MatchTurnStatus.SKIPPED, MatchTurnStatus.ACTIVE);
        assertThat(response.turns().get(1)).isEqualTo(new MatchTurnView(102L, 2, PLAYER_A, MatchTurnStatus.SKIPPED,
                T2, T3, T3));
    }

    @Test
    void anEndedMatchHasNoCurrentTurn() {
        Match finished = turnBasedMatch();
        finished.finish(MatchOutcome.PLAYER_B_WIN, T3.plusSeconds(60));
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(finished));
        when(turnRepository.findByMatchIdOrderByTurnNumberAsc(MATCH_ID)).thenReturn(List.of(
                submittedTurn(1, PLAYER_B, START, T2), skippedTurn(2, PLAYER_A, T2),
                submittedTurn(3, PLAYER_B, T3, T3.plusSeconds(60))));

        MatchTurnsResponse response = service.getTurns(MATCH_ID, PLAYER_B, false);

        assertThat(response.currentTurnNumber()).isNull();
        assertThat(response.currentTurnUserId()).isNull();
        assertThat(response.turnDeadline()).isNull();
        assertThat(response.consecutiveSkipsPlayerA()).isEqualTo(1);
        assertThat(response.turns()).hasSize(3);
    }

    @Test
    void adminMayReadAnyMatch() {
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(turnBasedMatch()));
        when(turnRepository.findByMatchIdOrderByTurnNumberAsc(MATCH_ID)).thenReturn(contractTurns());

        assertThat(service.getTurns(MATCH_ID, 6L, true).matchId()).isEqualTo(MATCH_ID);
    }

    @Test
    void unknownMatchIs404() {
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.empty());

        assertApiError(catchThrowable(() -> service.getTurns(MATCH_ID, PLAYER_A, false)), HttpStatus.NOT_FOUND,
                MatchExceptions.NOT_FOUND);
    }

    @Test
    void outsiderIs403BeforeTheModeIsRevealed() {
        Match solo = Match.privateRoomStarted(7L, PLAYER_A, 1350, PLAYER_B, 1280, false, 1800, 5L, START);
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(solo));

        assertApiError(catchThrowable(() -> service.getTurns(MATCH_ID, OUTSIDER, false)), HttpStatus.FORBIDDEN,
                MatchExceptions.NOT_PARTICIPANT);
        verifyNoInteractions(turnRepository);
    }

    @Test
    void aMatchThatIsNotTurnBasedIs400() {
        Match solo = Match.privateRoomStarted(7L, PLAYER_A, 1350, PLAYER_B, 1280, false, 1800, 5L, START);
        when(matchRepository.findById(MATCH_ID)).thenReturn(Optional.of(solo));

        assertApiError(catchThrowable(() -> service.getTurns(MATCH_ID, PLAYER_A, false)), HttpStatus.BAD_REQUEST,
                TurnQueryService.NOT_TURN_BASED);
        verifyNoInteractions(turnRepository);
    }
}
