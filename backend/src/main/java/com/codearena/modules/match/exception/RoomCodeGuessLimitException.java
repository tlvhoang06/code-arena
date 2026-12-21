package com.codearena.modules.match.exception;

import com.codearena.common.api.ApiException;
import org.springframework.http.HttpStatus;

/**
 * Too many requests naming a room code that does not exist (brute-force protection, api-contract 7.3.3) →
 * HTTP 429 with a {@code Retry-After} header (seconds), added by {@link MatchExceptionHandler}.
 */
public class RoomCodeGuessLimitException extends ApiException {

    public static final String MESSAGE = "Too many attempts with an unknown room code; try again later";

    private final long retryAfterSeconds;

    public RoomCodeGuessLimitException(long retryAfterSeconds) {
        super(HttpStatus.TOO_MANY_REQUESTS, MESSAGE);
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public long getRetryAfterSeconds() {
        return retryAfterSeconds;
    }
}
