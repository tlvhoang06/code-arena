package com.codearena.modules.match.exception;

import com.codearena.common.api.ApiException;
import org.springframework.http.HttpStatus;

/**
 * Business conflict with the current state of a match/queue/room resource → HTTP 409.
 *
 * <p>Extends the shared {@link ApiException} so it is still a 409 when thrown outside the match module's
 * controllers (e.g. by {@code MatchSubmissionGateway} called from the submission module), where only the
 * shared {@code GlobalExceptionHandler} applies.
 */
public class MatchConflictException extends ApiException {

    public MatchConflictException(String message) {
        super(HttpStatus.CONFLICT, message);
    }
}
