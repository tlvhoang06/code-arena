package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.exception.MatchConflictException;
import com.codearena.modules.match.exception.UnauthenticatedPlayerException;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import com.codearena.modules.match.repository.PrivateRoomRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Optional;

/**
 * Transaction that puts a user into the queue (validation + upsert of the user's single row).
 * Kept separate from {@link MatchmakingEngine} so the new row is committed (visible and unlocked)
 * before the immediate matching sweep runs in its own transaction.
 */
@Service
public class QueueRegistrar {

    static final String ACTIVE_MATCH_MESSAGE = "User already has an active match";
    static final String ACTIVE_ROOM_MESSAGE = "User is already in a private room";
    static final String ALREADY_QUEUED_MESSAGE = "User is already in matchmaking queue";

    private final MatchmakingQueueRepository queueRepository;
    private final MatchRepository matchRepository;
    private final PrivateRoomRepository privateRoomRepository;
    private final PlayerDirectory playerDirectory;

    public QueueRegistrar(
            MatchmakingQueueRepository queueRepository,
            MatchRepository matchRepository,
            PrivateRoomRepository privateRoomRepository,
            PlayerDirectory playerDirectory
    ) {
        this.queueRepository = queueRepository;
        this.matchRepository = matchRepository;
        this.privateRoomRepository = privateRoomRepository;
        this.playerDirectory = playerDirectory;
    }

    @Transactional
    public MatchmakingQueueEntry register(long userId, Instant now) {
        // Lock the user's queue row FIRST. If a sweep is pairing this row right now, we wait for its
        // commit; the active-match check below then runs after that commit (READ COMMITTED: each
        // statement sees data committed before it starts) and sees the new READY match → 409.
        // Checking the match before taking the lock would miss an uncommitted match and let us
        // overwrite the freshly MATCHED row back to SEARCHING (one user paired into two matches).
        Optional<MatchmakingQueueEntry> existing = queueRepository.findByUserIdForUpdate(userId);

        if (matchRepository.findActiveMatchOf(userId).isPresent()) {
            throw new MatchConflictException(ACTIVE_MATCH_MESSAGE);
        }
        if (privateRoomRepository.findActiveRoomOf(userId).isPresent()) {
            throw new MatchConflictException(ACTIVE_ROOM_MESSAGE);
        }
        if (existing.isPresent() && existing.get().isSearching() && now.isBefore(existing.get().getExpiresAt())) {
            throw new MatchConflictException(ALREADY_QUEUED_MESSAGE);
        }

        PlayerSnapshot player = playerDirectory.findPlayer(userId)
                .orElseThrow(() -> new UnauthenticatedPlayerException("Authenticated user no longer exists"));

        // Upsert by user_id: re-use the old MATCHED/CANCELLED/EXPIRED row (user_id is UNIQUE).
        MatchmakingQueueEntry entry = existing.orElseGet(() -> new MatchmakingQueueEntry(userId));
        entry.startSearching(
                player.eloRating(),
                EloPairingPolicy.INITIAL_TOLERANCE,
                now,
                now.plus(EloPairingPolicy.MAX_WAIT)
        );
        try {
            return queueRepository.saveAndFlush(entry);
        } catch (DataIntegrityViolationException ex) {
            // Two simultaneous first-time joins of the same user: UNIQUE(user_id) rejects the second one.
            throw new MatchConflictException(ALREADY_QUEUED_MESSAGE);
        }
    }
}
