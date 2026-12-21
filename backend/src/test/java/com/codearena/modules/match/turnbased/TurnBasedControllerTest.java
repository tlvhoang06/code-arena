package com.codearena.modules.match.turnbased;

import com.codearena.common.api.ApiException;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchTurnStatus;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.match.turnbased.dto.MatchTurnView;
import com.codearena.modules.match.turnbased.dto.MatchTurnsResponse;
import com.codearena.modules.user.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Web layer of {@code GET /api/matches/{id}/turns} with the real security chain, Jackson configuration and
 * exception handlers (service mocked): the JSON of api-contract 7.4.1 and its error codes.
 */
@SpringBootTest(properties = {
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false",
        "app.room.scheduler.enabled=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TurnBasedControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private TurnQueryService turnQueryService;

    private static Instant at(String time) {
        return Instant.parse("2026-11-30T" + time + "Z");
    }

    @Test
    void returnsTheContractExampleShape() throws Exception {
        when(turnQueryService.getTurns(55L, 1L, false)).thenReturn(new MatchTurnsResponse(55L, MatchMode.TURN_BASED,
                1L, 2L, 3, 2L, at("05:38:30"), 1, 0, List.of(
                new MatchTurnView(101L, 1, 2L, MatchTurnStatus.SUBMITTED, at("05:12:00"), at("05:22:00"),
                        at("05:18:30")),
                new MatchTurnView(102L, 2, 1L, MatchTurnStatus.SKIPPED, at("05:18:30"), at("05:28:30"),
                        at("05:28:30")),
                new MatchTurnView(103L, 3, 2L, MatchTurnStatus.ACTIVE, at("05:28:30"), at("05:38:30"), null))));

        mockMvc.perform(get("/api/matches/55/turns").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"matchId":55,"mode":"TURN_BASED","playerAId":1,"playerBId":2,
                         "currentTurnNumber":3,"currentTurnUserId":2,"turnDeadline":"2026-11-30T05:38:30Z",
                         "consecutiveSkipsPlayerA":1,"consecutiveSkipsPlayerB":0,
                         "turns":[
                          {"id":101,"turnNumber":1,"playerId":2,"status":"SUBMITTED",
                           "startedAt":"2026-11-30T05:12:00Z","deadlineAt":"2026-11-30T05:22:00Z",
                           "completedAt":"2026-11-30T05:18:30Z"},
                          {"id":102,"turnNumber":2,"playerId":1,"status":"SKIPPED",
                           "startedAt":"2026-11-30T05:18:30Z","deadlineAt":"2026-11-30T05:28:30Z",
                           "completedAt":"2026-11-30T05:28:30Z"},
                          {"id":103,"turnNumber":3,"playerId":2,"status":"ACTIVE",
                           "startedAt":"2026-11-30T05:28:30Z","deadlineAt":"2026-11-30T05:38:30Z",
                           "completedAt":null}]}
                        """, true));
    }

    @Test
    void requiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/matches/55/turns")).andExpect(status().isUnauthorized());
        verifyNoInteractions(turnQueryService);
    }

    @Test
    void adminRoleOfTheJwtIsPassedOn() throws Exception {
        UserPrincipal admin = new UserPrincipal(6L, "admin_1", UserRole.ADMIN);
        when(turnQueryService.getTurns(55L, 6L, true)).thenThrow(MatchExceptions.notFound());

        mockMvc.perform(get("/api/matches/55/turns").with(authentication(
                        UsernamePasswordAuthenticationToken.authenticated(admin, null, admin.getAuthorities()))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Match not found"))
                .andExpect(jsonPath("$.path").value("/api/matches/55/turns"));
    }

    @Test
    void outsiderIs403() throws Exception {
        when(turnQueryService.getTurns(55L, 3L, false)).thenThrow(MatchExceptions.notParticipant());

        mockMvc.perform(get("/api/matches/55/turns").with(user("3")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void matchThatIsNotTurnBasedIs400() throws Exception {
        when(turnQueryService.getTurns(42L, 1L, false))
                .thenThrow(ApiException.badRequest(TurnQueryService.NOT_TURN_BASED));

        mockMvc.perform(get("/api/matches/42/turns").with(user("1")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(TurnQueryService.NOT_TURN_BASED));
    }

    @Test
    void nonNumericIdIsABadRequest() throws Exception {
        mockMvc.perform(get("/api/matches/abc/turns").with(user("1"))).andExpect(status().isBadRequest());
        verifyNoInteractions(turnQueryService);
    }
}
