package com.codearena.modules.match.engine;

import com.codearena.common.api.ApiException;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.match.engine.dto.FinishResponse;
import com.codearena.modules.match.engine.dto.HeartbeatResponse;
import com.codearena.modules.match.engine.dto.MatchDetailResponse;
import com.codearena.modules.match.engine.dto.MatchPlayerView;
import com.codearena.modules.match.engine.dto.ReadyResponse;
import com.codearena.modules.match.engine.dto.TabAction;
import com.codearena.modules.match.engine.dto.TabLeaveResponse;
import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchOutcome;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.MatchExceptions;
import com.codearena.modules.user.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static com.codearena.modules.match.engine.EngineTestData.MATCH_ID;
import static com.codearena.modules.match.engine.EngineTestData.NOW;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Web layer of the match lifecycle API with the real security chain, Jackson configuration and exception
 * handlers (services mocked): JSON shapes of api-contract 7.2 and the status codes of 1.6.
 */
@SpringBootTest(properties = {
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MatchControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private MatchLifecycleService lifecycleService;
    @MockitoBean
    private MatchFinalizer matchFinalizer;

    @Test
    void endpointsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/matches/42")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/matches/42/ready")).andExpect(status().isUnauthorized());
        verifyNoInteractions(lifecycleService);
    }

    @Test
    void getReturnsTheContractShape() throws Exception {
        when(lifecycleService.getMatch(MATCH_ID, 1L, false)).thenReturn(new MatchDetailResponse(
                MATCH_ID, MatchMode.SOLO_RANKED, true, MatchStatus.IN_PROGRESS,
                new MatchPlayerView(1L, "Coder A", 1350, 1350, true),
                new MatchPlayerView(2L, "Coder B", 1280, 1280, true),
                5L, null, null, null, false, 1800, null, NOW, null, NOW.minusSeconds(30)));

        mockMvc.perform(get("/api/matches/42").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"id":42,"mode":"SOLO_RANKED","isRanked":true,"status":"IN_PROGRESS",
                         "playerA":{"id":1,"displayName":"Coder A","eloRating":1350,"eloBefore":1350,"isReady":true},
                         "playerB":{"id":2,"displayName":"Coder B","eloRating":1280,"eloBefore":1280,"isReady":true},
                         "problemId":5,"privateRoomId":null,"winnerId":null,"outcome":null,"eloApplied":false,
                         "durationSeconds":1800,"readyDeadlineAt":null,"startedAt":"2026-11-30T05:22:30Z",
                         "endedAt":null,"createdAt":"2026-11-30T05:22:00Z"}
                        """, true));
    }

    @Test
    void jwtPrincipalIsResolvedToItsUserIdAndAdminRole() throws Exception {
        UserPrincipal admin = new UserPrincipal(6L, "admin_1", UserRole.ADMIN);
        when(lifecycleService.getMatch(MATCH_ID, 6L, true)).thenThrow(MatchExceptions.notFound());

        mockMvc.perform(get("/api/matches/42").with(authentication(
                        UsernamePasswordAuthenticationToken.authenticated(admin, null, admin.getAuthorities()))))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value("Match not found"))
                .andExpect(jsonPath("$.path").value("/api/matches/42"));
    }

    @Test
    void outsiderGetsForbidden() throws Exception {
        when(lifecycleService.getMatch(MATCH_ID, 3L, false)).thenThrow(MatchExceptions.notParticipant());

        mockMvc.perform(get("/api/matches/42").with(user("3")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void nonNumericIdIsABadRequest() throws Exception {
        mockMvc.perform(get("/api/matches/abc").with(user("1"))).andExpect(status().isBadRequest());
        verifyNoInteractions(lifecycleService);
    }

    @Test
    void literalQueueRoutesStillWinOverTheIdRoute() throws Exception {
        mockMvc.perform(get("/api/matches/active").with(user("1"))).andExpect(status().isOk());
        verifyNoInteractions(lifecycleService);
    }

    @Test
    void readyReturnsTheContractShape() throws Exception {
        when(lifecycleService.ready(MATCH_ID, 1L))
                .thenReturn(new ReadyResponse(MATCH_ID, 1L, true, false, NOW.plusSeconds(15)));

        mockMvc.perform(post("/api/matches/42/ready").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"matchId":42,"userId":1,"ready":true,"bothReady":false,
                         "readyDeadlineAt":"2026-11-30T05:22:45Z"}
                        """, true));
    }

    @Test
    void readyConflictIs409() throws Exception {
        when(lifecycleService.ready(MATCH_ID, 1L)).thenThrow(new MatchConflictException("Ready check has expired"));

        mockMvc.perform(post("/api/matches/42/ready").with(user("1")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("Ready check has expired"));
    }

    @Test
    void heartbeatReturnsServerTime() throws Exception {
        when(lifecycleService.heartbeat(MATCH_ID, 1L)).thenReturn(new HeartbeatResponse(MATCH_ID, 1L, NOW));

        mockMvc.perform(post("/api/matches/42/heartbeat").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"matchId":42,"userId":1,"serverTime":"2026-11-30T05:22:30Z"}
                        """, true));
    }

    @Test
    void tabLeaveAcceptsLeaveAndReturn() throws Exception {
        when(lifecycleService.tabLeave(MATCH_ID, 1L, TabAction.LEAVE))
                .thenReturn(new TabLeaveResponse(MATCH_ID, 1L, TabAction.LEAVE, NOW));

        mockMvc.perform(post("/api/matches/42/tab-leave").with(user("1"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"LEAVE\"}"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"matchId":42,"userId":1,"action":"LEAVE","serverTime":"2026-11-30T05:22:30Z"}
                        """, true));
    }

    @Test
    void tabLeaveRejectsMissingOrUnknownAction() throws Exception {
        mockMvc.perform(post("/api/matches/42/tab-leave").with(user("1"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/matches/42/tab-leave").with(user("1"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"AWAY\"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(lifecycleService);
    }

    @Test
    void finishIsAdminOnly() throws Exception {
        mockMvc.perform(post("/api/matches/42/finish").with(user("1").roles("CODER"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"PLAYER_A_WIN\",\"reason\":\"ACCEPTED_FIRST\"}"))
                .andExpect(status().isForbidden());
        verifyNoInteractions(matchFinalizer);
    }

    @Test
    void adminFinishReturnsTheContractShape() throws Exception {
        when(matchFinalizer.finishByAdmin(MATCH_ID, MatchOutcome.PLAYER_A_WIN, MatchFinishReason.ACCEPTED_FIRST))
                .thenReturn(new FinishResponse(MATCH_ID, MatchStatus.FINISHED, MatchOutcome.PLAYER_A_WIN, 1L, true,
                        1363, 1267, 13, -13, NOW));

        mockMvc.perform(post("/api/matches/42/finish").with(user("6").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"PLAYER_A_WIN\",\"reason\":\"ACCEPTED_FIRST\"}"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"matchId":42,"status":"FINISHED","outcome":"PLAYER_A_WIN","winnerId":1,"eloApplied":true,
                         "playerAEloAfter":1363,"playerBEloAfter":1267,"playerAEloDelta":13,"playerBEloDelta":-13,
                         "endedAt":"2026-11-30T05:22:30Z"}
                        """, true));
    }

    @Test
    void adminFinishOfACompletedMatchIs400MatchAlreadyCompleted() throws Exception {
        when(matchFinalizer.finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED))
                .thenThrow(MatchExceptions.alreadyCompleted());

        mockMvc.perform(post("/api/matches/42/finish").with(user("6").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"DRAW\",\"reason\":\"TIME_EXPIRED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Match already completed"));
        // TC-05 / NFR-06: an idempotency error is a business error, never retried.
        verify(matchFinalizer, times(1)).finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED);
    }

    @Test
    void adminFinishIsRetriedAfterADeadlock() throws Exception {
        when(matchFinalizer.finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED))
                .thenThrow(new CannotAcquireLockException("deadlock detected"))
                .thenReturn(new FinishResponse(MATCH_ID, MatchStatus.FINISHED, MatchOutcome.DRAW, null, true,
                        1347, 1283, -3, 3, NOW));

        mockMvc.perform(post("/api/matches/42/finish").with(user("6").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"DRAW\",\"reason\":\"TIME_EXPIRED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.playerAEloDelta").value(-3))
                .andExpect(jsonPath("$.playerBEloDelta").value(3));
        verify(matchFinalizer, times(2)).finishByAdmin(MATCH_ID, MatchOutcome.DRAW, MatchFinishReason.TIME_EXPIRED);
    }

    @Test
    void adminFinishValidatesTheBody() throws Exception {
        mockMvc.perform(post("/api/matches/42/finish").with(user("6").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"outcome\":\"DRAW\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("reason: must not be null"));
        when(matchFinalizer.finishByAdmin(MATCH_ID, MatchOutcome.CANCELLED, MatchFinishReason.FORFEIT))
                .thenThrow(ApiException.badRequest("outcome CANCELLED cannot finish a match"));
        mockMvc.perform(post("/api/matches/42/finish").with(user("6").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"outcome\":\"CANCELLED\",\"reason\":\"FORFEIT\"}"))
                .andExpect(status().isBadRequest());
    }
}
