package com.codearena.modules.match.queue;

import com.codearena.modules.match.entity.Match;
import com.codearena.modules.match.entity.MatchmakingQueueEntry;
import com.codearena.modules.match.entity.QueueStatus;
import com.codearena.modules.match.queue.event.MatchFoundEvent;
import com.codearena.modules.match.queue.event.QueueExpiredEvent;
import com.codearena.modules.match.queue.port.PlayerDirectory;
import com.codearena.modules.match.queue.port.PlayerSnapshot;
import com.codearena.modules.match.queue.port.ProblemSelectorPort;
import com.codearena.modules.match.repository.MatchRepository;
import com.codearena.modules.match.repository.MatchmakingQueueRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

/**
 * Queue worker logic, split into two <b>independent</b> transactions (each called through the Spring
 * proxy by {@link MatchmakingScheduler} / {@link MatchmakingQueueService}):
 * <ul>
 *   <li>{@link #expireStaleEntries()}: lock SEARCHING rows past their 3 minutes and mark them EXPIRED.</li>
 *   <li>{@link #pairPlayers()}: lock all SEARCHING rows not locked by someone else
 *       ({@code FOR UPDATE SKIP LOCKED}, FIFO), refresh {@code current_tolerance}, pair them
 *       ({@link EloPairingPolicy}) and, for each pair, create the {@code matches} row (READY, ranked,
 *       ready deadline +15s) and mark both queue rows MATCHED.</li>
 * </ul>
 * Why two transactions: any error while pairing (problem selection, insert of {@code matches}) rolls
 * back the whole pairing step. If expiry lived in the same transaction it would be rolled back too, on
 * every tick, and the queue would stay stuck forever. Kept apart, expiry always progresses, so players
 * caught in a failing pair leave the queue after 3 minutes (with QUEUE_EXPIRED) and pairing recovers.
 *
 * <p>Commit releases the locks; STOMP events are only sent after commit
 * ({@link MatchmakingNotificationListener}), so clients never hear about a rolled back match.
 *
 * <p>The pairing "now" is read <b>after</b> the rows are locked. Every row returned by the lock query
 * was committed before it ran, so its {@code joined_at} (taken before that commit) is ≤ now, hence
 * {@code matches.created_at >= joined_at} for both players. {@code GET /api/matches/queue/status}
 * relies on that inequality to find the {@code matchId} of a MATCHED row (api-contract 1.9).
 */
@Service
public class MatchmakingEngine {

    public static final Duration READY_CHECK_WINDOW = Duration.ofSeconds(15);

    private final MatchmakingQueueRepository queueRepository;
    private final MatchRepository matchRepository;
    private final PlayerDirectory playerDirectory;
    private final ProblemSelectorPort problemSelector;
    private final ApplicationEventPublisher eventPublisher;
    private final Clock clock;

    @Autowired
    public MatchmakingEngine(
            MatchmakingQueueRepository queueRepository,
            MatchRepository matchRepository,
            PlayerDirectory playerDirectory,
            ProblemSelectorPort problemSelector,
            ApplicationEventPublisher eventPublisher
    ) {
        this(queueRepository, matchRepository, playerDirectory, problemSelector, eventPublisher, Clock.systemUTC());
    }

    MatchmakingEngine(
            MatchmakingQueueRepository queueRepository,
            MatchRepository matchRepository,
            PlayerDirectory playerDirectory,
            ProblemSelectorPort problemSelector,
            ApplicationEventPublisher eventPublisher,
            Clock clock
    ) {
        this.queueRepository = queueRepository;
        this.matchRepository = matchRepository;
        this.playerDirectory = playerDirectory;
        this.problemSelector = problemSelector;
        this.eventPublisher = eventPublisher;
        this.clock = clock;
    }

    /**
     * Expiry step (own transaction): SEARCHING rows that reached 3 minutes → EXPIRED, and a
     * {@link QueueExpiredEvent} per row (pushed after commit).
     *
     * @return the entries expired by this call
     */
    @Transactional
    public List<MatchmakingQueueEntry> expireStaleEntries() {
        List<MatchmakingQueueEntry> expired = queueRepository.lockExpiredSearchingEntries(clock.instant());
        for (MatchmakingQueueEntry entry : expired) {
            entry.setStatus(QueueStatus.EXPIRED);
            eventPublisher.publishEvent(new QueueExpiredEvent(entry.getId(), entry.getUserId()));
        }
        return expired;
    }

    /**
     * Pairing step (own transaction). Rows already past their 3 minutes are skipped here, never paired;
     * {@link #expireStaleEntries()} flips them to EXPIRED.
     */
    @Transactional
    public MatchingCycleResult pairPlayers() {
        List<MatchmakingQueueEntry> locked = queueRepository.lockSearchingEntries();
        if (locked.isEmpty()) {
            return MatchingCycleResult.empty();
        }
        // Read the clock only now, after the lock query (see class Javadoc).
        Instant now = clock.instant();

        List<MatchmakingQueueEntry> searching = new ArrayList<>();
        for (MatchmakingQueueEntry entry : locked) {
            if (!now.isBefore(entry.getExpiresAt())) {
                continue;
            }
            int tolerance = EloPairingPolicy.toleranceAt(entry.getJoinedAt(), now);
            if (entry.getCurrentTolerance() == null || entry.getCurrentTolerance() != tolerance) {
                entry.setCurrentTolerance(tolerance);
            }
            searching.add(entry);
        }

        List<EloPairingPolicy.Pair> pairs = EloPairingPolicy.pairUp(searching, now);
        if (pairs.isEmpty()) {
            return MatchingCycleResult.empty();
        }

        Map<Long, PlayerSnapshot> players = playerDirectory.findPlayers(pairs.stream()
                .flatMap(pair -> Stream.of(pair.first().getUserId(), pair.second().getUserId()))
                .toList());

        List<Match> created = new ArrayList<>(pairs.size());
        for (EloPairingPolicy.Pair pair : pairs) {
            created.add(createMatch(pair.first(), pair.second(), players, now));
        }
        return new MatchingCycleResult(created);
    }

    /**
     * Deletes MATCHED/CANCELLED/EXPIRED rows whose initial 3-minute window is over (api-contract 7.1.1).
     */
    @Transactional
    public int purgeFinishedEntries(Instant now) {
        return queueRepository.deleteFinishedEntriesExpiredBefore(now);
    }

    private Match createMatch(
            MatchmakingQueueEntry first,
            MatchmakingQueueEntry second,
            Map<Long, PlayerSnapshot> players,
            Instant now
    ) {
        Long problemId = problemSelector.selectProblem(
                first.getUserId(), first.getEloRating(),
                second.getUserId(), second.getEloRating()
        ).orElse(null);

        Match match = matchRepository.save(Match.soloRankedReadyCheck(
                first.getUserId(), first.getEloRating(),
                second.getUserId(), second.getEloRating(),
                problemId,
                now,
                now.plus(READY_CHECK_WINDOW)
        ));
        first.setStatus(QueueStatus.MATCHED);
        second.setStatus(QueueStatus.MATCHED);

        eventPublisher.publishEvent(new MatchFoundEvent(
                match.getId(),
                match.getMode(),
                match.getStatus(),
                snapshotOf(first, players),
                snapshotOf(second, players),
                match.getReadyDeadlineAt()
        ));
        return match;
    }

    /** Display name from the user module; ELO = the queue snapshot (same value stored as elo_before). */
    private static PlayerSnapshot snapshotOf(MatchmakingQueueEntry entry, Map<Long, PlayerSnapshot> players) {
        PlayerSnapshot player = players.get(entry.getUserId());
        String displayName = player != null ? player.displayName() : null;
        return new PlayerSnapshot(entry.getUserId(), displayName, entry.getEloRating());
    }
}
