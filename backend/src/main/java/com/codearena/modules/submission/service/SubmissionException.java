package com.codearena.modules.submission.service;

import org.springframework.http.HttpStatus;

/** A rejected submission request, carrying the HTTP status required by the API contract. */
public class SubmissionException extends RuntimeException {

    private final HttpStatus status;

    public SubmissionException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
