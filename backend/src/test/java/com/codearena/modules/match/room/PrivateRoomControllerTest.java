package com.codearena.modules.match.room;

import com.codearena.common.api.ApiException;
import com.codearena.modules.match.entity.PrivateRoomStatus;
import com.codearena.modules.match.entity.RoomMode;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.RoomCodeGuessLimitException;
import com.codearena.modules.match.room.dto.CreateRoomRequest;
import com.codearena.modules.match.room.dto.RankedConsentResponse;
import com.codearena.modules.match.room.dto.RoomKickResponse;
import com.codearena.modules.match.room.dto.RoomLeaveResponse;
import com.codearena.modules.match.room.dto.RoomReadyResponse;
import com.codearena.modules.match.room.dto.RoomResponse;
import com.codearena.modules.match.room.dto.RoomStartResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import static com.codearena.modules.match.room.RoomTestData.CODE;
import static com.codearena.modules.match.room.RoomTestData.GUEST;
import static com.codearena.modules.match.room.RoomTestData.HOST;
import static com.codearena.modules.match.room.RoomTestData.IP;
import static com.codearena.modules.match.room.RoomTestData.NOW;
import static com.codearena.modules.match.room.RoomTestData.ROOM_ID;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Web layer of the Private Room API with the real security chain, Jackson configuration and exception handlers
 * (service mocked): JSON shapes of api-contract 7.3, the status codes of 1.6 and the 429 {@code Retry-After}.
 */
@SpringBootTest(properties = {
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false",
        "app.room.scheduler.enabled=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PrivateRoomControllerTest {

    private static final RoomResponse WAITING_ROOM = new RoomResponse(ROOM_ID, CODE, HOST, null, RoomMode.SOLO,
            false, false, false, false, false, 30, PrivateRoomStatus.WAITING, NOW, NOW);

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PrivateRoomService roomService;

    private static RequestPostProcessor fromIp() {
        return request -> {
            request.setRemoteAddr(IP);
            return request;
        };
    }

    @Test
    void endpointsRequireAuthentication() throws Exception {
        mockMvc.perform(post("/api/rooms")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/rooms/" + CODE)).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/rooms/join").contentType(MediaType.APPLICATION_JSON)
                .content("{\"roomCode\":\"A3B7K9\"}")).andExpect(status().isUnauthorized());
        verifyNoInteractions(roomService);
    }

    @Test
    void createReturns201WithTheContractShape() throws Exception {
        when(roomService.create(HOST, new CreateRoomRequest(30, false, RoomMode.SOLO))).thenReturn(WAITING_ROOM);

        mockMvc.perform(post("/api/rooms").with(user("1")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"durationMinutes\":30,\"isRanked\":false,\"mode\":\"SOLO\"}"))
                .andExpect(status().isCreated())
                .andExpect(content().json("""
                        {"id":7,"roomCode":"A3B7K9","hostId":1,"guestId":null,"mode":"SOLO","isRanked":false,
                         "hostRankedAgreed":false,"guestRankedAgreed":false,"hostReady":false,"guestReady":false,
                         "durationMinutes":30,"status":"WAITING","lastActivityAt":"2026-11-30T05:22:00Z",
                         "createdAt":"2026-11-30T05:22:00Z"}
                        """, true));
    }

    @Test
    void createWithoutBodyUsesTheDefaults() throws Exception {
        when(roomService.create(HOST, CreateRoomRequest.defaults())).thenReturn(WAITING_ROOM);

        mockMvc.perform(post("/api/rooms").with(user("1"))).andExpect(status().isCreated());
    }

    @Test
    void createWithIsRankedKeepsTheJsonName() throws Exception {
        when(roomService.create(HOST, new CreateRoomRequest(null, true, null))).thenReturn(WAITING_ROOM);

        mockMvc.perform(post("/api/rooms").with(user("1")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"isRanked\":true}"))
                .andExpect(status().isCreated());
        verify(roomService).create(HOST, new CreateRoomRequest(null, true, null));
    }

    @Test
    void createWithDurationOutOfRangeIsBadRequest() throws Exception {
        mockMvc.perform(post("/api/rooms").with(user("1")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"durationMinutes\":121}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.path").value("/api/rooms"));
        verifyNoInteractions(roomService);
    }

    @Test
    void createWithUnknownModeIsBadRequest() throws Exception {
        mockMvc.perform(post("/api/rooms").with(user("1")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mode\":\"DUO\"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(roomService);
    }

    @Test
    void createWhileBusyIsConflict() throws Exception {
        when(roomService.create(any(Long.class), any(CreateRoomRequest.class)))
                .thenThrow(new MatchConflictException(PrivateRoomService.IN_QUEUE));

        mockMvc.perform(post("/api/rooms").with(user("1")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(PrivateRoomService.IN_QUEUE));
    }

    @Test
    void joinPassesCodeUserAndClientIp() throws Exception {
        when(roomService.join(" a3b7k9 ", GUEST, IP)).thenReturn(WAITING_ROOM);

        mockMvc.perform(post("/api/rooms/join").with(user("2")).with(fromIp())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"roomCode\":\" a3b7k9 \"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.roomCode").value(CODE));
    }

    @Test
    void joinWithMalformedCodeIsBadRequest() throws Exception {
        mockMvc.perform(post("/api/rooms/join").with(user("2")).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"roomCode\":\"ABC\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("roomCode: must be a 6-character room code"));
        mockMvc.perform(post("/api/rooms/join").with(user("2")).contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(roomService);
    }

    @Test
    void joinErrorsKeepTheirStatusCodes() throws Exception {
        when(roomService.join("AAAAAA", GUEST, IP)).thenThrow(ApiException.notFound(PrivateRoomService.ROOM_NOT_FOUND));
        when(roomService.join("BBBBBB", GUEST, IP)).thenThrow(ApiException.forbidden(PrivateRoomService.KICKED));
        when(roomService.join("CCCCCC", GUEST, IP)).thenThrow(ApiException.badRequest("Host cannot join their own room"));
        when(roomService.join("DDDDDD", GUEST, IP)).thenThrow(new MatchConflictException("Room already has a guest"));

        mockMvc.perform(join("AAAAAA")).andExpect(status().isNotFound());
        mockMvc.perform(join("BBBBBB")).andExpect(status().isForbidden());
        mockMvc.perform(join("CCCCCC")).andExpect(status().isBadRequest());
        mockMvc.perform(join("DDDDDD")).andExpect(status().isConflict());
    }

    @Test
    void tooManyGuessesIs429WithRetryAfter() throws Exception {
        when(roomService.join("AAAAAA", GUEST, IP)).thenThrow(new RoomCodeGuessLimitException(42));
        when(roomService.get("AAAAAA", GUEST, IP)).thenThrow(new RoomCodeGuessLimitException(7));

        mockMvc.perform(join("AAAAAA"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "42"))
                .andExpect(jsonPath("$.status").value(429))
                .andExpect(jsonPath("$.error").value("Too Many Requests"))
                .andExpect(jsonPath("$.message").value(RoomCodeGuessLimitException.MESSAGE))
                .andExpect(jsonPath("$.path").value("/api/rooms/join"));
        mockMvc.perform(get("/api/rooms/AAAAAA").with(user("2")).with(fromIp()))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "7"));
    }

    @Test
    void getReturnsTheRoom() throws Exception {
        when(roomService.get(CODE, GUEST, IP)).thenReturn(WAITING_ROOM);

        mockMvc.perform(get("/api/rooms/" + CODE).with(user("2")).with(fromIp()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.isRanked").value(false))
                .andExpect(jsonPath("$.mode").value("SOLO"));
    }

    @Test
    void leaveReturnsTheContractShape() throws Exception {
        when(roomService.leave(CODE, GUEST, IP))
                .thenReturn(RoomLeaveResponse.left(CODE, GUEST, PrivateRoomStatus.WAITING));

        mockMvc.perform(post("/api/rooms/" + CODE + "/leave").with(user("2")).with(fromIp()))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"roomCode":"A3B7K9","userId":2,"action":"LEFT","roomStatus":"WAITING"}
                        """, true));
    }

    @Test
    void kickReturnsTheContractShape() throws Exception {
        when(roomService.kick(CODE, HOST, IP)).thenReturn(RoomKickResponse.kicked(CODE, GUEST));

        mockMvc.perform(post("/api/rooms/" + CODE + "/kick").with(user("1")).with(fromIp()))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"roomCode":"A3B7K9","kickedUserId":2,"message":"Guest has been kicked"}
                        """, true));
    }

    @Test
    void readyReturnsTheContractShape() throws Exception {
        when(roomService.ready(CODE, GUEST, IP, true))
                .thenReturn(new RoomReadyResponse(CODE, true, true, PrivateRoomStatus.READY));

        mockMvc.perform(post("/api/rooms/" + CODE + "/ready").with(user("2")).with(fromIp())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ready\":true}"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"roomCode":"A3B7K9","hostReady":true,"guestReady":true,"roomStatus":"READY"}
                        """, true));
    }

    @Test
    void readyWithoutTheFieldIsBadRequest() throws Exception {
        mockMvc.perform(post("/api/rooms/" + CODE + "/ready").with(user("2"))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/rooms/" + CODE + "/ready").with(user("2"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"ready\":\"yes\"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(roomService);
    }

    @Test
    void rankedConsentReturnsTheContractShape() throws Exception {
        when(roomService.rankedConsent(CODE, HOST, IP, true)).thenReturn(new RankedConsentResponse(
                CODE, true, false, false, false, false, PrivateRoomStatus.WAITING));

        mockMvc.perform(patch("/api/rooms/" + CODE + "/ranked-consent").with(user("1")).with(fromIp())
                        .contentType(MediaType.APPLICATION_JSON).content("{\"agreed\":true}"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"roomCode":"A3B7K9","hostRankedAgreed":true,"guestRankedAgreed":false,"isRanked":false,
                         "hostReady":false,"guestReady":false,"roomStatus":"WAITING"}
                        """, true));
    }

    @Test
    void startReturnsTheContractShape() throws Exception {
        when(roomService.start(CODE, HOST, IP))
                .thenReturn(RoomStartResponse.started(CODE, 50L, PrivateRoomStatus.IN_PROGRESS));

        mockMvc.perform(post("/api/rooms/" + CODE + "/start").with(user("1")).with(fromIp()))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"roomCode":"A3B7K9","matchId":50,"roomStatus":"IN_PROGRESS","message":"Match started"}
                        """, true));
    }

    @Test
    void startOfAWaitingRoomIsConflict() throws Exception {
        when(roomService.start(CODE, HOST, IP)).thenThrow(new MatchConflictException("Room is not ready"));

        mockMvc.perform(post("/api/rooms/" + CODE + "/start").with(user("1")).with(fromIp()))
                .andExpect(status().isConflict());
    }

    private org.springframework.test.web.servlet.RequestBuilder join(String code) {
        return post("/api/rooms/join").with(user("2")).with(fromIp())
                .contentType(MediaType.APPLICATION_JSON).content("{\"roomCode\":\"" + code + "\"}");
    }
}
