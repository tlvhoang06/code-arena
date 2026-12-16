package com.codearena.modules.submission.judge;

import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.Verdict;
import com.codearena.modules.submission.problem.JudgeProblem;
import com.codearena.modules.submission.problem.JudgeTestCase;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JudgeTest {

    private static final JudgeProblem PROBLEM = new JudgeProblem(1, 1000, 256);
    private static final List<JudgeTestCase> TESTS = List.of(
            new JudgeTestCase(1, "1 2", "3"),
            new JudgeTestCase(2, "4 5", "SECRET-EXPECTED-9")
    );

    private final FakeGoJudge goJudge = new FakeGoJudge();
    private final Judge judge = new Judge(goJudge);

    @Test
    void compilesOnceRunsEveryTestAndKeepsTheHighestUsage() {
        goJudge.answer(compiled("main"),
                ran("Accepted", "3\n", 12_000_000, 2048 * 1024),
                ran("Accepted", "SECRET-EXPECTED-9  \r\n\n", 30_500_000, 1024 * 1024));

        JudgeOutcome outcome = judge.judge(Language.CPP17, "code", PROBLEM, TESTS);

        assertThat(outcome.verdict()).isEqualTo(Verdict.ACCEPTED);
        assertThat(outcome.passedTestCases()).isEqualTo(2);
        assertThat(outcome.totalTestCases()).isEqualTo(2);
        assertThat(outcome.executionTimeMs()).isEqualTo(31);
        assertThat(outcome.memoryUsedKb()).isEqualTo(2048);
        assertThat(goJudge.commands).hasSize(3);
        assertThat(goJudge.commands.get(0).copyOutCached()).containsExactly("main");
        assertThat(goJudge.commands.subList(1, 3)).allSatisfy(run -> {
            assertThat(run.copyIn().get("main").fileId()).isEqualTo("FILE");
            assertThat(run.memoryLimit()).isEqualTo(256L * 1024 * 1024);
            assertThat(run.cpuLimit()).isEqualTo(1_000_000_000L);
        });
        assertThat(goJudge.commands.get(1).files().get(0).content()).isEqualTo("1 2");
        assertThat(goJudge.commands.toString()).doesNotContain("SECRET-EXPECTED");
        assertThat(goJudge.deleted).containsExactly("FILE");
    }

    @Test
    void stopsAtTheFirstWrongAnswer() {
        goJudge.answer(compiled("main"), ran("Accepted", "4\n", 1, 1024));

        JudgeOutcome outcome = judge.judge(Language.CPP17, "code", PROBLEM, TESTS);

        assertThat(outcome.verdict()).isEqualTo(Verdict.WRONG_ANSWER);
        assertThat(outcome.passedTestCases()).isZero();
        assertThat(goJudge.commands).hasSize(2);
        assertThat(goJudge.deleted).containsExactly("FILE");
    }

    @ParameterizedTest
    @CsvSource({
            "Time Limit Exceeded,   TIME_LIMIT_EXCEEDED",
            "Memory Limit Exceeded, MEMORY_LIMIT_EXCEEDED",
            "Output Limit Exceeded, OUTPUT_LIMIT_EXCEEDED",
            "Nonzero Exit Status,   RUNTIME_ERROR",
            "Signalled,             RUNTIME_ERROR",
            "Dangerous Syscall,     RUNTIME_ERROR",
            "Internal Error,        SYSTEM_ERROR",
            "File Error,            SYSTEM_ERROR"
    })
    void mapsRunStatusToVerdict(String status, Verdict expected) {
        goJudge.answer(compiled("main"), ran(status, "", 1, 1024));

        assertThat(judge.judge(Language.CPP17, "code", PROBLEM, TESTS).verdict()).isEqualTo(expected);
    }

    @Test
    void reportsAFloodOfOutputAsOutputLimitExceededEvenWhenGoJudgeSaysNonzeroExit() {
        String flood = "x".repeat(Judge.MIN_OUTPUT_BYTES + 100);
        goJudge.answer(compiled("main"), ran("Nonzero Exit Status", flood, 1, 1024));

        assertThat(judge.judge(Language.CPP17, "code", PROBLEM, TESTS).verdict())
                .isEqualTo(Verdict.OUTPUT_LIMIT_EXCEEDED);
    }

    @Test
    void reportsCompilerMessageTruncatedWithoutRunningTests() {
        goJudge.answer(new GoJudgeResult("Nonzero Exit Status", 1, null, 0, 0,
                Map.of("stderr", "error: " + "y".repeat(100_000)), null, null));

        JudgeOutcome outcome = judge.judge(Language.CPP17, "code", PROBLEM, TESTS);

        assertThat(outcome.verdict()).isEqualTo(Verdict.COMPILATION_ERROR);
        assertThat(outcome.compileOutput()).startsWith("error:").hasSizeLessThan(Judge.MAX_MESSAGE_CHARS + 50);
        assertThat(goJudge.commands).hasSize(1);
        assertThat(goJudge.deleted).isEmpty();
    }

    @Test
    void deletesTheCompiledFileWhenGoJudgeFailsMidway() {
        goJudge.answer(compiled("main"));

        assertThatThrownBy(() -> judge.judge(Language.CPP17, "code", PROBLEM, TESTS))
                .isInstanceOf(GoJudgeException.class);
        assertThat(goJudge.deleted).containsExactly("FILE");
    }

    @Test
    void neverRunsAboveTheMemoryCapAndKeepsUserCodeOutOfCommandLines() {
        goJudge.answer(compiled("Main.jar"), ran("Accepted", "3", 1, 1024));

        judge.judge(Language.JAVA17, "$(rm -rf /)", new JudgeProblem(1, 10_000, 1024), TESTS.subList(0, 1));

        GoJudgeCommand compile = goJudge.commands.get(0);
        GoJudgeCommand run = goJudge.commands.get(1);
        assertThat(compile.args().toString()).doesNotContain("rm -rf");
        assertThat(compile.copyIn().get("Main.java").content()).isEqualTo("$(rm -rf /)");
        assertThat(run.memoryLimit()).isEqualTo(256L * 1024 * 1024);
        assertThat(run.args()).contains("-Xmx192m");
        assertThat(run.clockLimit()).isLessThan(15_000_000_000L);
    }

    @Test
    void anAcceptedRunWithoutItsStdoutIsNeverAnAcceptedAnswer() {
        JudgeTestCase emptyExpected = new JudgeTestCase(1, "1 2", "");
        goJudge.answer(compiled("main"),
                new GoJudgeResult("Accepted", 0, null, 1, 1024, Map.of("stderr", ""), null, null));

        JudgeOutcome outcome = judge.judge(Language.CPP17, "code", PROBLEM, List.of(emptyExpected));

        assertThat(outcome.verdict()).isEqualTo(Verdict.SYSTEM_ERROR);
        assertThat(outcome.passedTestCases()).isZero();
    }

    @Test
    void anEmptyStdoutIsStillAValidAnswerWhenNothingIsExpected() {
        goJudge.answer(compiled("main"), ran("Accepted", "", 1, 1024));

        JudgeOutcome outcome = judge.judge(Language.CPP17, "code", PROBLEM, List.of(new JudgeTestCase(1, "", "")));

        assertThat(outcome.verdict()).isEqualTo(Verdict.ACCEPTED);
    }

    @Test
    void treatsAProblemWithoutTestsAsSystemError() {
        assertThat(judge.judge(Language.CPP17, "code", PROBLEM, List.of()).verdict())
                .isEqualTo(Verdict.SYSTEM_ERROR);
        assertThat(goJudge.commands).isEmpty();
    }

    private static GoJudgeResult compiled(String artifact) {
        return new GoJudgeResult("Accepted", 0, null, 0, 0, Map.of(), Map.of(artifact, "FILE"), null);
    }

    private static GoJudgeResult ran(String status, String stdout, long timeNanos, long memoryBytes) {
        return new GoJudgeResult(status, "Accepted".equals(status) ? 0 : 1, null, timeNanos, memoryBytes,
                Map.of("stdout", stdout, "stderr", ""), null, null);
    }

    private static final class FakeGoJudge implements GoJudgeClient {
        private final Deque<GoJudgeResult> answers = new ArrayDeque<>();
        private final List<GoJudgeCommand> commands = new ArrayList<>();
        private final List<String> deleted = new ArrayList<>();

        void answer(GoJudgeResult... results) {
            answers.addAll(List.of(results));
        }

        @Override
        public GoJudgeResult run(GoJudgeCommand command) {
            commands.add(command);
            GoJudgeResult next = answers.poll();
            if (next == null) {
                throw new GoJudgeException("unreachable");
            }
            return next;
        }

        @Override
        public void deleteFile(String fileId) {
            deleted.add(fileId);
        }
    }
}
