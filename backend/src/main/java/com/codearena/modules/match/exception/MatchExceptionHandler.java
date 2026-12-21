package com.codearena.modules.match.exception;

import com.codearena.common.api.ApiErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.time.Instant;

/**
 * Maps match-module business exceptions to the shared {@link ApiErrorResponse} format.
 *
 * <p>The shared {@code GlobalExceptionHandler} currently only handles validation (400) and maps every
 * other {@link Exception} to 500. This advice is limited to the match module's controllers and runs
 * first ({@link Ordered#HIGHEST_PRECEDENCE}) so 409/401 are not swallowed as 500, and adds the
 * {@code Retry-After} header to the 429 of the room-code guess limiter. Once Task #7 adds
 * generic 401/403/404/409 handlers to {@code GlobalExceptionHandler}, only the 429 handler needs to stay.
 */
@RestControllerAdvice(basePackages = "com.codearena.modules.match")
@Order(Ordered.HIGHEST_PRECEDENCE)
public class MatchExceptionHandler {

    @ExceptionHandler(MatchConflictException.class)
    public ResponseEntity<ApiErrorResponse> handleConflict(MatchConflictException ex, HttpServletRequest request) {
        return build(HttpStatus.CONFLICT, ex.getMessage(), request);
    }

    @ExceptionHandler(UnauthenticatedPlayerException.class)
    public ResponseEntity<ApiErrorResponse> handleUnauthenticated(
            UnauthenticatedPlayerException ex,
            HttpServletRequest request
    ) {
        return build(HttpStatus.UNAUTHORIZED, ex.getMessage(), request);
    }

    /** 429 of the room-code guess limiter, with {@code Retry-After} (seconds) as RFC 9110 recommends. */
    @ExceptionHandler(RoomCodeGuessLimitException.class)
    public ResponseEntity<ApiErrorResponse> handleRoomCodeGuessLimit(
            RoomCodeGuessLimitException ex,
            HttpServletRequest request
    ) {
        ResponseEntity<ApiErrorResponse> response = build(HttpStatus.TOO_MANY_REQUESTS, ex.getMessage(), request);
        return ResponseEntity.status(response.getStatusCode())
                .header(HttpHeaders.RETRY_AFTER, Long.toString(ex.getRetryAfterSeconds()))
                .body(response.getBody());
    }

    /** A non-numeric path id such as {@code /api/matches/abc} is a bad request, not a 500. */
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiErrorResponse> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request
    ) {
        return build(HttpStatus.BAD_REQUEST, "Invalid value for parameter '" + ex.getName() + "'", request);
    }

    private ResponseEntity<ApiErrorResponse> build(HttpStatus status, String message, HttpServletRequest request) {
        ApiErrorResponse body = new ApiErrorResponse(
                Instant.now(),
                status.value(),
                status.getReasonPhrase(),
                message,
                request.getRequestURI()
        );
        return ResponseEntity.status(status).body(body);
    }
}
