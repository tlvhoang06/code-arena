package com.codearena.modules.match.queue;

import com.codearena.modules.match.queue.dto.ActiveSessionResponse;
import com.codearena.modules.match.queue.dto.QueueJoinResponse;
import com.codearena.modules.match.queue.dto.QueueLeaveResponse;
import com.codearena.modules.match.queue.dto.QueueStatusResponse;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Matchmaking queue REST API (api-contract 7.1). All endpoints require authentication (any role).
 */
@RestController
@RequestMapping("/api/matches")
public class MatchmakingQueueController {

    private final MatchmakingQueueService queueService;
    private final CurrentUserProvider currentUserProvider;

    public MatchmakingQueueController(MatchmakingQueueService queueService, CurrentUserProvider currentUserProvider) {
        this.queueService = queueService;
        this.currentUserProvider = currentUserProvider;
    }

    @PostMapping("/queue/join")
    public QueueJoinResponse join() {
        return queueService.join(currentUserProvider.currentUserId());
    }

    @DeleteMapping("/queue/leave")
    public QueueLeaveResponse leave() {
        return queueService.leave(currentUserProvider.currentUserId());
    }

    @GetMapping("/queue/status")
    public QueueStatusResponse status() {
        return queueService.getStatus(currentUserProvider.currentUserId());
    }

    /** Literal path: takes precedence over the future {@code GET /api/matches/{id}} (Task #19). */
    @GetMapping("/active")
    public ActiveSessionResponse active() {
        return queueService.getActive(currentUserProvider.currentUserId());
    }
}
