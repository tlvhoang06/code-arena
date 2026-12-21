package com.codearena.modules.match.engine;

import com.codearena.modules.match.entity.Match;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory presence of the players of IN_PROGRESS matches: last heartbeat and "tab left" instant
 * (api-contract 7.2.3 / 7.2.4, 1.9). V2 has no column for these, so they live in
 * {@link ConcurrentHashMap}s, safe for the HTTP threads and the scheduler at the same time.
 *
 * <p><b>Restart grace.</b> After a restart the maps are empty. A player with no heartbeat recorded is
 * considered last seen at {@code max(match.started_at, tracker start)}, so every IN_PROGRESS match gets a
 * fresh 3 minutes instead of being forfeited at once. Deadlines that matter for fairness (Ready Check,
 * end of match, judge wait) are stored in the DB and are not affected by a restart.
 *
 * <p><b>Limit (MVP):</b> one backend instance. With several instances this state must move to a shared
 * store (Redis), like the JWT blacklist.
 */
@Component
public class MatchPresenceTracker {

    private record Key(long matchId, long userId) {
    }

    private final Map<Key, Instant> lastHeartbeat = new ConcurrentHashMap<>();
    private final Map<Key, Instant> tabLeftAt = new ConcurrentHashMap<>();
    private final Set<Key> disconnectAnnounced = ConcurrentHashMap.newKeySet();
    private final Instant trackingSince;

    @Autowired
    public MatchPresenceTracker() {
        this(Clock.systemUTC());
    }

    MatchPresenceTracker(Clock clock) {
        this.trackingSince = clock.instant();
    }

    /** Records a heartbeat (never moves backwards) and re-arms the {@code OPPONENT_DISCONNECTED} notice. */
    public void heartbeat(long matchId, long userId, Instant now) {
        Key key = new Key(matchId, userId);
        lastHeartbeat.merge(key, now, (previous, current) -> current.isAfter(previous) ? current : previous);
        disconnectAnnounced.remove(key);
    }

    /**
     * Records that the player left the tab. A second LEAVE without RETURN keeps the first instant, so
     * repeating LEAVE cannot push the 30s deadline back.
     *
     * @return the instant the player is considered to have left
     */
    public Instant tabLeft(long matchId, long userId, Instant now) {
        return tabLeftAt.merge(new Key(matchId, userId), now, (previous, current) -> previous);
    }

    public void tabReturned(long matchId, long userId) {
        tabLeftAt.remove(new Key(matchId, userId));
    }

    /** Last moment the server knows the player was there (see restart grace in the class Javadoc). */
    public Instant lastSeen(Match match, long userId) {
        Instant seen = latest(trackingSince, match.getStartedAt());
        return latest(seen, lastHeartbeat.get(new Key(match.getId(), userId)));
    }

    /** The earliest of "last seen + 3 min" and "tab left + 30s" (tab leave wins a tie). */
    public ForfeitDeadline forfeitDeadline(Match match, long userId) {
        ForfeitDeadline disconnect = new ForfeitDeadline(
                lastSeen(match, userId).plus(MatchTimingRules.DISCONNECT_FORFEIT_AFTER),
                MatchFinishReason.OPPONENT_DISCONNECTED);
        Instant leftAt = tabLeftAt.get(new Key(match.getId(), userId));
        if (leftAt == null) {
            return disconnect;
        }
        ForfeitDeadline tabLeave = new ForfeitDeadline(
                leftAt.plus(MatchTimingRules.TAB_LEAVE_FORFEIT_AFTER), MatchFinishReason.OPPONENT_TAB_LEAVE);
        return tabLeave.at().isAfter(disconnect.at()) ? disconnect : tabLeave;
    }

    /**
     * @return {@code true} exactly once per silence: when the player has sent no heartbeat for
     *         {@link MatchTimingRules#DISCONNECT_NOTICE_AFTER}. The next heartbeat re-arms it.
     */
    public boolean shouldAnnounceDisconnect(Match match, long userId, Instant now) {
        Instant seen = lastSeen(match, userId);
        if (now.isBefore(seen.plus(MatchTimingRules.DISCONNECT_NOTICE_AFTER))) {
            return false;
        }
        return disconnectAnnounced.add(new Key(match.getId(), userId));
    }

    /** Drops everything known about a match once it is over (no memory leak). */
    public void forget(long matchId) {
        lastHeartbeat.keySet().removeIf(key -> key.matchId() == matchId);
        tabLeftAt.keySet().removeIf(key -> key.matchId() == matchId);
        disconnectAnnounced.removeIf(key -> key.matchId() == matchId);
    }

    private static Instant latest(Instant a, Instant b) {
        if (b == null) {
            return a;
        }
        return b.isAfter(a) ? b : a;
    }
}
