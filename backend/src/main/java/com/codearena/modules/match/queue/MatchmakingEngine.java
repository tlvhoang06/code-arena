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
 * One matching sweep = one DB transaction:
 * <ol>
 *   <li>lock all SEARCHING rows not locked by someone else ({@code FOR UPDATE SKIP LOCKED}, FIFO);</li>
 *   <li>expire rows that reached 3 minutes;</li>
 *   <li>refresh {@code current_tolerance} of the others and pair them ({@link EloPairingPolicy});</li>
 *   <li>for each pair: create the {@code matches} row (READY, ranked, ready deadline +15s) and mark
 *       both queue rows MATCHED.</li>
 * </ol>
 * Commit releases the locks; STOMP events are only sent after commit
 * ({@link MatchmakingNotificationListener}), so clients never hear about a rolled back match.
 *
 * <p>The sweep's "now" is read <b>after</b> the rows are locked. Every row returned by the lock query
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

    @Transactional
    public MatchingCycleResult runCycle() {
        List<MatchmakingQueueEntry> locked = queueRepository.lockSearchingEntries();
        if (locked.isEmpty()) {
            return MatchingCycleResult.empty();
        }
        // Read the clock only now, after the lock query (see class Javadoc).
        Instant now = clock.instant();

        List<MatchmakingQueueEntry> expired = new ArrayList<>();
        List<MatchmakingQueueEntry> searching = new ArrayList<>();
        for (MatchmakingQueueEntry entry : locked) {
            if (!now.isBefore(entry.getExpiresAt())) {
                entry.setStatus(QueueStatus.EXPIRED);
                expired.add(entry);
                eventPublisher.publishEvent(new QueueExpiredEvent(entry.getId(), entry.getUserId()));
            } else {
                int tolerance = EloPairingPolicy.toleranceAt(entry.getJoinedAt(), now);
                if (entry.getCurrentTolerance() == null || entry.getCurrentTolerance() != tolerance) {
                    entry.setCurrentTolerance(tolerance);
                }
                searching.add(entry);
            }
        }

        List<EloPairingPolicy.Pair> pairs = EloPairingPolicy.pairUp(searching, now);
        if (pairs.isEmpty()) {
            return new MatchingCycleResult(List.of(), expired);
        }

        Map<Long, PlayerSnapshot> players = playerDirectory.findPlayers(pairs.stream()
                .flatMap(pair -> Stream.of(pair.first().getUserId(), pair.second().getUserId()))
                .toList());

        List<Match> created = new ArrayList<>(pairs.size());
        for (EloPairingPolicy.Pair pair : pairs) {
            created.add(createMatch(pair.first(), pair.second(), players, now));
        }
        return new MatchingCycleResult(created, expired);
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
