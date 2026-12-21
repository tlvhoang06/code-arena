package com.codearena.modules.submission.service;

import com.codearena.modules.contest.ContestSubmissionGateway;
import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.Submission;
import com.codearena.modules.submission.domain.SubmissionRepository;
import com.codearena.modules.submission.domain.SubmissionStatus;
import com.codearena.modules.submission.domain.Verdict;
import com.codearena.modules.submission.judge.GoJudgeException;
import com.codearena.modules.submission.judge.Judge;
import com.codearena.modules.submission.judge.JudgeOutcome;
import com.codearena.modules.submission.problem.JudgeProblem;
import com.codearena.modules.submission.problem.JudgeTestCase;
import com.codearena.modules.submission.problem.ProblemCatalog;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** What the worker leaves behind when the judge or the database fails: a system error, never an AC. */
class JudgeWorkerTest {

    private final SubmissionRepository repository = mock(SubmissionRepository.class);
    private final ProblemCatalog problems = mock(ProblemCatalog.class);
    private final Judge judge = mock(Judge.class);
    private final ContestSubmissionGateway contests = mock(ContestSubmissionGateway.class);
    private final JudgeWorker worker = new JudgeWorker(repository, problems, judge, contests);
    private Submission submission;

    @BeforeEach
    void queueOne() {
        submission = Submission.queued(1L, 2L, Language.CPP17, "code");
        when(repository.claim(7L)).thenReturn(1);
        when(repository.findById(7L)).thenReturn(Optional.of(submission));
        when(problems.findProblem(2L)).thenReturn(Optional.of(new JudgeProblem(2L, 1000, 256)));
        when(problems.findTestCases(2L)).thenReturn(List.of(new JudgeTestCase(1, "1", "1")));
    }

    @Test
    void recordsASystemErrorWhenGoJudgeCannotBeReached() {
        when(judge.judge(any(), any(), any(), any())).thenThrow(new GoJudgeException("down"));

        worker.process(7L);

        assertThat(submission.getStatus()).isEqualTo(SubmissionStatus.SYSTEM_ERROR);
        assertThat(submission.getVerdict()).isEqualTo(Verdict.SYSTEM_ERROR);
        assertThat(submission.getTotalTestCases()).isEqualTo(1);
        assertThat(submission.getPassedTestCases()).isZero();
        verify(repository).save(submission);
    }

    @Test
    void recordsASystemErrorWhenTheResultCannotBeStored() {
        when(judge.judge(any(), any(), any(), any())).thenReturn(
                new JudgeOutcome(Verdict.ACCEPTED, 5, 2048, 1, 1, null, null));
        when(repository.save(submission))
                .thenThrow(new IllegalStateException("constraint violated"))
                .thenReturn(submission);

        worker.process(7L);

        verify(repository, times(2)).save(submission);
        assertThat(submission.getStatus()).isEqualTo(SubmissionStatus.SYSTEM_ERROR);
        assertThat(submission.getVerdict()).isEqualTo(Verdict.SYSTEM_ERROR);
        assertThat(submission.getErrorMessage()).isEqualTo("Could not store the result");
    }

    @Test
    void skipsASubmissionThatAnotherWorkerAlreadyTook() {
        when(repository.claim(7L)).thenReturn(0);

        worker.process(7L);

        verify(judge, times(0)).judge(any(), any(), any(), any());
    }
}
