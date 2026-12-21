package com.codearena.modules.submission.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

/** One submission attempt; only the judging fields change after creation. */
@Entity
@Table(name = "submissions")
public class Submission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private Long userId;

    @Column(name = "problem_id", nullable = false, updatable = false)
    private Long problemId;

    @Column(name = "match_id", updatable = false)
    private Long matchId;

    @Column(name = "contest_id", updatable = false)
    private Long contestId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, updatable = false)
    private Language language;

    @Column(name = "source_code", nullable = false, columnDefinition = "text", updatable = false)
    private String sourceCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private SubmissionStatus status;

    @Enumerated(EnumType.STRING)
    @Column(length = 30)
    private Verdict verdict;

    @Column(name = "execution_time_ms")
    private Integer executionTimeMs;

    @Column(name = "memory_used_kb")
    private Integer memoryUsedKb;

    @Column(name = "passed_test_cases", nullable = false)
    private int passedTestCases;

    @Column(name = "total_test_cases", nullable = false)
    private int totalTestCases;

    @Column(name = "compile_output", columnDefinition = "text")
    private String compileOutput;

    @Column(name = "error_message", columnDefinition = "text")
    private String errorMessage;

    @Column(name = "submitted_at", nullable = false, updatable = false)
    private Instant submittedAt;

    @Column(name = "judged_at")
    private Instant judgedAt;

    protected Submission() {
        // required by JPA
    }

    public static Submission queued(Long userId, Long problemId, Language language, String sourceCode) {
        return queued(userId, problemId, language, sourceCode, null);
    }

    /** A submission into a contest when {@code contestId} is set; its {@code submittedAt} decides if it counts. */
    public static Submission queued(Long userId, Long problemId, Language language, String sourceCode,
                                    Long contestId) {
        Submission submission = new Submission();
        submission.userId = userId;
        submission.problemId = problemId;
        submission.contestId = contestId;
        submission.language = language;
        submission.sourceCode = sourceCode;
        submission.status = SubmissionStatus.QUEUED;
        submission.submittedAt = now();
        return submission;
    }

    public void complete(Verdict verdict, Integer executionTimeMs, Integer memoryUsedKb,
                         int passedTestCases, int totalTestCases,
                         String compileOutput, String errorMessage) {
        this.status = verdict == Verdict.SYSTEM_ERROR ? SubmissionStatus.SYSTEM_ERROR : SubmissionStatus.COMPLETED;
        this.verdict = verdict;
        this.executionTimeMs = executionTimeMs;
        this.memoryUsedKb = memoryUsedKb;
        this.passedTestCases = passedTestCases;
        this.totalTestCases = totalTestCases;
        this.compileOutput = compileOutput;
        this.errorMessage = errorMessage;
        this.judgedAt = now();
    }

    private static Instant now() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public Long getProblemId() {
        return problemId;
    }

    public Long getMatchId() {
        return matchId;
    }

    public Long getContestId() {
        return contestId;
    }

    public Language getLanguage() {
        return language;
    }

    public String getSourceCode() {
        return sourceCode;
    }

    public SubmissionStatus getStatus() {
        return status;
    }

    public Verdict getVerdict() {
        return verdict;
    }

    public Integer getExecutionTimeMs() {
        return executionTimeMs;
    }

    public Integer getMemoryUsedKb() {
        return memoryUsedKb;
    }

    public int getPassedTestCases() {
        return passedTestCases;
    }

    public int getTotalTestCases() {
        return totalTestCases;
    }

    public String getCompileOutput() {
        return compileOutput;
    }

    public String getErrorMessage() {
        return errorMessage;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public Instant getJudgedAt() {
        return judgedAt;
    }
}
