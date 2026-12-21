package com.codearena.modules.submission.judge;

public class GoJudgeException extends RuntimeException {

    public GoJudgeException(String message) {
        super(message);
    }

    public GoJudgeException(String message, Throwable cause) {
        super(message, cause);
    }
}
