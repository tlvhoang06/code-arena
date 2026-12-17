package com.codearena.modules.match.room;

import com.codearena.modules.match.queue.CurrentUserProvider;
import com.codearena.modules.match.room.dto.CreateRoomRequest;
import com.codearena.modules.match.room.dto.JoinRoomRequest;
import com.codearena.modules.match.room.dto.RankedConsentRequest;
import com.codearena.modules.match.room.dto.RankedConsentResponse;
import com.codearena.modules.match.room.dto.RoomKickResponse;
import com.codearena.modules.match.room.dto.RoomLeaveResponse;
import com.codearena.modules.match.room.dto.RoomReadyRequest;
import com.codearena.modules.match.room.dto.RoomReadyResponse;
import com.codearena.modules.match.room.dto.RoomResponse;
import com.codearena.modules.match.room.dto.RoomStartResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Private Room REST API (Task #21, api-contract 7.3). Every endpoint requires authentication; membership/host
 * checks are done by {@link PrivateRoomService}. The client IP ({@code remoteAddr}) feeds the room-code guess
 * limiter.
 */
@RestController
@RequestMapping("/api/rooms")
public class PrivateRoomController {

    private final PrivateRoomService roomService;
    private final CurrentUserProvider currentUserProvider;

    public PrivateRoomController(PrivateRoomService roomService, CurrentUserProvider currentUserProvider) {
        this.roomService = roomService;
        this.currentUserProvider = currentUserProvider;
    }

    /** The body is optional: no body means a 30-minute unranked SOLO room. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RoomResponse create(@Valid @RequestBody(required = false) CreateRoomRequest request) {
        return roomService.create(currentUserProvider.currentUserId(),
                request != null ? request : CreateRoomRequest.defaults());
    }

    /** The code travels in the body; there is no {@code POST /{code}} route it could be confused with. */
    @PostMapping("/join")
    public RoomResponse join(@Valid @RequestBody JoinRoomRequest request, HttpServletRequest http) {
        return roomService.join(request.roomCode(), currentUserProvider.currentUserId(), http.getRemoteAddr());
    }

    @GetMapping("/{code}")
    public RoomResponse get(@PathVariable("code") String code, HttpServletRequest http) {
        return roomService.get(code, currentUserProvider.currentUserId(), http.getRemoteAddr());
    }

    @PostMapping("/{code}/leave")
    public RoomLeaveResponse leave(@PathVariable("code") String code, HttpServletRequest http) {
        return roomService.leave(code, currentUserProvider.currentUserId(), http.getRemoteAddr());
    }

    @PostMapping("/{code}/kick")
    public RoomKickResponse kick(@PathVariable("code") String code, HttpServletRequest http) {
        return roomService.kick(code, currentUserProvider.currentUserId(), http.getRemoteAddr());
    }

    @PostMapping("/{code}/ready")
    public RoomReadyResponse ready(
            @PathVariable("code") String code,
            @Valid @RequestBody RoomReadyRequest request,
            HttpServletRequest http
    ) {
        return roomService.ready(code, currentUserProvider.currentUserId(), http.getRemoteAddr(), request.ready());
    }

    @PatchMapping("/{code}/ranked-consent")
    public RankedConsentResponse rankedConsent(
            @PathVariable("code") String code,
            @Valid @RequestBody RankedConsentRequest request,
            HttpServletRequest http
    ) {
        return roomService.rankedConsent(code, currentUserProvider.currentUserId(), http.getRemoteAddr(),
                request.agreed());
    }

    @PostMapping("/{code}/start")
    public RoomStartResponse start(@PathVariable("code") String code, HttpServletRequest http) {
        return roomService.start(code, currentUserProvider.currentUserId(), http.getRemoteAddr());
    }
}
