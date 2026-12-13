package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.MatchMode;
import com.codearena.modules.match.entity.MatchStatus;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.queue.dto.ActiveMatchView;
import com.codearena.modules.match.queue.dto.ActiveRoomView;
import com.codearena.modules.match.queue.dto.ActiveSessionResponse;
import com.codearena.modules.match.queue.dto.OpponentView;
import com.codearena.modules.match.queue.dto.QueueJoinResponse;
import com.codearena.modules.match.queue.dto.QueueLeaveResponse;
import com.codearena.modules.match.queue.dto.QueueStatusResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static com.codearena.modules.match.queue.QueueTestData.NOW;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Web layer of the queue API with the real security chain, Jackson configuration and exception
 * handlers (the service is mocked).
 */
@SpringBootTest(properties = "app.matchmaking.scheduler.enabled=false")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MatchmakingQueueControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private MatchmakingQueueService queueService;

    @Test
    void queueEndpointsRequireAuthentication() throws Exception {
        mockMvc.perform(post("/api/matches/queue/join")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/matches/active")).andExpect(status().isUnauthorized());
        verifyNoInteractions(queueService);
    }

    @Test
    void joinReturnsContractShapeWithoutMatchIdWhileSearching() throws Exception {
        when(queueService.join(1L)).thenReturn(new QueueJoinResponse(1L, 1L, 1350, 100, QueueStatus.SEARCHING,
                NOW, NOW.plusSeconds(180), null));

        mockMvc.perform(post("/api/matches/queue/join").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"queueId":1,"userId":1,"eloRating":1350,"currentTolerance":100,"status":"SEARCHING",
                         "joinedAt":"2026-11-30T05:22:00Z","expiresAt":"2026-11-30T05:25:00Z"}
                        """, true));
    }

    @Test
    void joinIncludesMatchIdWhenPairedImmediately() throws Exception {
        when(queueService.join(1L)).thenReturn(new QueueJoinResponse(1L, 1L, 1350, 100, QueueStatus.MATCHED,
                NOW, NOW.plusSeconds(180), 42L));

        mockMvc.perform(post("/api/matches/queue/join").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("MATCHED"))
                .andExpect(jsonPath("$.matchId").value(42));
    }

    @Test
    void joinConflictIsMappedTo409ApiErrorResponse() throws Exception {
        when(queueService.join(1L)).thenThrow(new MatchConflictException("User already has an active match"));

        mockMvc.perform(post("/api/matches/queue/join").with(user("1")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409))
                .andExpect(jsonPath("$.error").value("Conflict"))
                .andExpect(jsonPath("$.message").value("User already has an active match"))
                .andExpect(jsonPath("$.path").value("/api/matches/queue/join"))
                .andExpect(jsonPath("$.timestamp").exists());
    }

    @Test
    void nonNumericPrincipalIsMappedTo401() throws Exception {
        mockMvc.perform(post("/api/matches/queue/join").with(user("coder_a")))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
        verifyNoInteractions(queueService);
    }

    @Test
    void leaveReturnsMessage() throws Exception {
        when(queueService.leave(1L)).thenReturn(QueueLeaveResponse.of(1L));

        mockMvc.perform(delete("/api/matches/queue/leave").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"message":"Left matchmaking queue","userId":1}
                        """, true));
    }

    @Test
    void statusWhileSearching() throws Exception {
        when(queueService.getStatus(1L)).thenReturn(QueueStatusResponse.searching(
                1L, 1350, 200, NOW, NOW.plusSeconds(180), 30));

        mockMvc.perform(get("/api/matches/queue/status").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"inQueue":true,"queueId":1,"eloRating":1350,"currentTolerance":200,"status":"SEARCHING",
                         "joinedAt":"2026-11-30T05:22:00Z","expiresAt":"2026-11-30T05:25:00Z","waitedSeconds":30}
                        """, true));
    }

    @Test
    void statusWhenMatched() throws Exception {
        when(queueService.getStatus(1L)).thenReturn(QueueStatusResponse.matched(
                42L, MatchStatus.READY, NOW.plusSeconds(45)));

        mockMvc.perform(get("/api/matches/queue/status").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"inQueue":false,"status":"MATCHED","matchId":42,"matchStatus":"READY",
                         "readyDeadlineAt":"2026-11-30T05:22:45Z"}
                        """, true));
    }

    @Test
    void statusWhenNotInQueueOnlyHasInQueueFalse() throws Exception {
        when(queueService.getStatus(1L)).thenReturn(QueueStatusResponse.notInQueue());

        mockMvc.perform(get("/api/matches/queue/status").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("{\"inQueue\":false}", true));
    }

    @Test
    void activeKeepsIsRankedPrefixAndExplicitNulls() throws Exception {
        when(queueService.getActive(1L)).thenReturn(new ActiveSessionResponse(
                new ActiveMatchView(42L, MatchMode.SOLO_RANKED, true, MatchStatus.IN_PROGRESS,
                        new OpponentView(2L, "Coder B", 1280), 5L, null,
                        NOW.plusSeconds(30), NOW.plusSeconds(1830)),
                null,
                NOW.plusSeconds(480)));

        mockMvc.perform(get("/api/matches/active").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"match":{"id":42,"mode":"SOLO_RANKED","isRanked":true,"status":"IN_PROGRESS",
                                  "opponent":{"id":2,"displayName":"Coder B","eloRating":1280},
                                  "problemId":5,"readyDeadlineAt":null,
                                  "startedAt":"2026-11-30T05:22:30Z","serverEndTime":"2026-11-30T05:52:30Z"},
                         "room":null,
                         "serverTime":"2026-11-30T05:30:00Z"}
                        """, true));
    }

    @Test
    void activeWithRoomOnly() throws Exception {
        when(queueService.getActive(1L)).thenReturn(new ActiveSessionResponse(
                null,
                new ActiveRoomView("A3B7K9", "HOST", PrivateRoomStatus.WAITING, "SOLO", null),
                NOW.plusSeconds(60)));

        mockMvc.perform(get("/api/matches/active").with(user("1")))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"match":null,
                         "room":{"roomCode":"A3B7K9","role":"HOST","status":"WAITING","mode":"SOLO","matchId":null},
                         "serverTime":"2026-11-30T05:23:00Z"}
                        """, true));
    }
}
