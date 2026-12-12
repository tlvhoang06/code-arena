package com.codearena.modules.auth;

import java.time.Clock;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * In-memory store for revoked JWT {@code jti} identifiers until their natural expiry.
 */
@Service
public class TokenBlacklistService {

    private final ConcurrentHashMap<String, Instant> revokedTokens = new ConcurrentHashMap<>();
    private final Clock clock;

    @Autowired
    public TokenBlacklistService() {
        this(Clock.systemUTC());
    }

    TokenBlacklistService(Clock clock) {
        this.clock = clock;
    }

    /**
     * Marks a token {@code jti} as revoked until {@code expiresAt}, pruning expired entries.
     */
    public void blacklist(String jti, Instant expiresAt) {
        purgeExpired();
        if (jti == null || jti.isBlank() || expiresAt == null) {
            return;
        }
        if (expiresAt.isAfter(clock.instant())) {
            revokedTokens.put(jti, expiresAt);
        }
    }

    /**
     * Returns whether {@code jti} is currently revoked and not yet expired.
     */
    public boolean isBlacklisted(String jti) {
        if (jti == null || jti.isBlank()) {
            return false;
        }
        Instant expiresAt = revokedTokens.get(jti);
        if (expiresAt == null) {
            return false;
        }
        if (!expiresAt.isAfter(clock.instant())) {
            revokedTokens.remove(jti, expiresAt);
            return false;
        }
        return true;
    }

    int size() {
        purgeExpired();
        return revokedTokens.size();
    }

    private void purgeExpired() {
        Instant now = clock.instant();
        revokedTokens.entrySet().removeIf(entry -> !entry.getValue().isAfter(now));
    }
}
