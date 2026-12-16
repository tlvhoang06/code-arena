package com.codearena.modules.submission.judge;

public interface GoJudgeClient {

    /** @throws GoJudgeException if go-judge cannot be reached or answers unusably */
    GoJudgeResult run(GoJudgeCommand command);

    /** Best effort: a failure is logged, and go-judge expires the file on its own. */
    void deleteFile(String fileId);
}
