package com.codearena.modules.submission.service;

import com.codearena.modules.contest.ContestSubmissionGateway;
import com.codearena.modules.submission.domain.Submission;
import com.codearena.modules.submission.domain.SubmissionRepository;
import com.codearena.modules.submission.judge.GoJudgeException;
import com.codearena.modules.submission.judge.Judge;
import com.codearena.modules.submission.judge.JudgeOutcome;
import com.codearena.modules.submission.problem.JudgeProblem;
import com.codearena.modules.submission.problem.JudgeTestCase;
import com.codearena.modules.submission.problem.ProblemCatalog;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.List;

/** Judges one submission: QUEUED → RUNNING → COMPLETED or SYSTEM_ERROR. */
@Component
class JudgeWorker {

    private static final Logger log = LoggerFactory.getLogger(JudgeWorker.class);

    private final SubmissionRepository repository;
    private final ProblemCatalog problems;
    private final Judge judge;
    private final ContestSubmissionGateway contests;

    JudgeWorker(SubmissionRepository repository, ProblemCatalog problems, Judge judge,
                ContestSubmissionGateway contests) {
        this.repository = repository;
        this.problems = problems;
        this.judge = judge;
        this.contests = contests;
    }

    void process(Long submissionId) {
        if (repository.claim(submissionId) == 0) {
            return;
        }
        Submission submission = repository.findById(submissionId).orElseThrow();
        JudgeOutcome outcome = evaluate(submission);
        if (Thread.currentThread().isInterrupted()) {
            return; // shutting down: stays RUNNING and is queued again at the next start
        }
        try {
            store(submission, outcome);
        } catch (RuntimeException ex) {
            // e.g. the database rejects the result; without this the submission would stay RUNNING.
            log.error("Could not store the result of submission {}; recording a system error", submissionId, ex);
            store(submission, JudgeOutcome.systemError(outcome.totalTestCases(), "Could not store the result"));
        }
        log.info("Submission {} judged: {}", submissionId, submission.getVerdict());
        if (submission.getContestId() != null) {
            // The verdict is committed by now (save runs in its own transaction); this call never throws.
            contests.onSubmissionJudged(submission.getContestId(), submission.getUserId());
        }
    }

    private void store(Submission submission, JudgeOutcome outcome) {
        submission.complete(outcome.verdict(), outcome.executionTimeMs(), outcome.memoryUsedKb(),
                outcome.passedTestCases(), outcome.totalTestCases(),
                outcome.compileOutput(), outcome.errorMessage());
        repository.save(submission);
    }

    private JudgeOutcome evaluate(Submission submission) {
        int total = 0;
        try {
            JudgeProblem problem = problems.findProblem(submission.getProblemId()).orElseThrow(
                    () -> new IllegalStateException("Problem " + submission.getProblemId() + " is missing"));
            List<JudgeTestCase> tests = problems.findTestCases(problem.id());
            total = tests.size();
            return judge.judge(submission.getLanguage(), submission.getSourceCode(), problem, tests);
        } catch (GoJudgeException ex) {
            log.error("go-judge failed for submission {}", submission.getId(), ex);
            return JudgeOutcome.systemError(total, "Judge service is unavailable");
        } catch (RuntimeException ex) {
            log.error("Could not judge submission {}", submission.getId(), ex);
            return JudgeOutcome.systemError(total, "Internal judging error");
        }
    }
}
