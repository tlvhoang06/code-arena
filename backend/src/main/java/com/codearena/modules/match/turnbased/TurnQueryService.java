package com.codearena.modules.match.turnbased;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.MatchTurn;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchTurnRepository;
import com.codearena.modules.match.turnbased.dto.MatchTurnView;
import com.codearena.modules.match.turnbased.dto.MatchTurnsResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Read side of the turns of a TURN_BASED match (api-contract 7.4.1). */
@Service
public class TurnQueryService {

    static final String NOT_TURN_BASED = "Match is not a TURN_BASED match";

    private final MatchRepository matchRepository;
    private final MatchTurnRepository turnRepository;

    public TurnQueryService(MatchRepository matchRepository, MatchTurnRepository turnRepository) {
        this.matchRepository = matchRepository;
        this.turnRepository = turnRepository;
    }

    /**
     * {@code GET /api/matches/{id}/turns}. Guards in order: unknown match (404), caller neither a player nor ADMIN
     * (403), match not TURN_BASED (400). The mode is only revealed to people allowed to see the match.
     */
    @Transactional(readOnly = true)
    public MatchTurnsResponse getTurns(long matchId, long userId, boolean admin) {
        Match match = matchRepository.findById(matchId).orElseThrow(MatchExceptions::notFound);
        if (!admin && !match.involves(userId)) {
            throw MatchExceptions.notParticipant();
        }
        if (!match.isTurnBased()) {
            throw ApiException.badRequest(NOT_TURN_BASED);
        }
        TurnHistory history = TurnHistory.of(turnRepository.findByMatchIdOrderByTurnNumberAsc(matchId));
        MatchTurn current = match.getStatus() == MatchStatus.IN_PROGRESS ? history.active().orElse(null) : null;
        return new MatchTurnsResponse(
                match.getId(),
                match.getMode(),
                match.getPlayerAId(),
                match.getPlayerBId(),
                current != null ? current.getTurnNumber() : null,
                current != null ? current.getPlayerId() : null,
                current != null ? current.getDeadlineAt() : null,
                history.consecutiveSkips(match.getPlayerAId()),
                history.consecutiveSkips(match.getPlayerBId()),
                history.turns().stream().map(MatchTurnView::of).toList()
        );
    }
}
