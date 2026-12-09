package com.codearena.modules.match.exception;

/**
 * The request has no usable player identity (no authentication, or a principal that is not a
 * known user id) → HTTP 401.
 */
public class UnauthenticatedPlayerException extends RuntimeException {

    public UnauthenticatedPlayerException(String message) {
        super(message);
    }
}
