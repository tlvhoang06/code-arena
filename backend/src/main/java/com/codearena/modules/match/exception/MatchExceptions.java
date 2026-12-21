package com.codearena.modules.match.exception;

import com.codearena.common.api.ApiException;

/**
 * Factory for the match lifecycle errors that have a fixed message in the api-contract. All of them are
 * {@link ApiException}s, mapped to {@code ApiErrorResponse} by the shared {@code GlobalExceptionHandler}.
 */
public final class MatchExceptions {

    /** TC-05 / api-contract 1.6: finishing a FINISHED/CANCELLED match is a 400, not a 409. */
    public static final String ALREADY_COMPLETED = "Match already completed";
    public static final String NOT_FOUND = "Match not found";
    public static final String NOT_PARTICIPANT = "User is not a participant of this match";

    private MatchExceptions() {
    }

    public static ApiException notFound() {
        return ApiException.notFound(NOT_FOUND);
    }

    public static ApiException notParticipant() {
        return ApiException.forbidden(NOT_PARTICIPANT);
    }

    public static ApiException alreadyCompleted() {
        return ApiException.badRequest(ALREADY_COMPLETED);
    }
}
