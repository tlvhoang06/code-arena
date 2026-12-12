package com.codearena.modules.match.exception;

/**
 * Business conflict with the current state of a match/queue/room resource → HTTP 409.
 */
public class MatchConflictException extends RuntimeException {

    public MatchConflictException(String message) {
        super(message);
    }
}
