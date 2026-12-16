package com.codearena.modules.submission.judge;

import com.codearena.modules.submission.domain.Language;
import com.codearena.modules.submission.domain.Verdict;
import com.codearena.modules.submission.problem.JudgeProblem;
import com.codearena.modules.submission.problem.JudgeTestCase;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Semaphore;

/**
 * Compiles a submission once, then runs the cached artifact against each test case in order,
 * stopping at the first failure. Expected output stays here and is never sent to the sandbox.
 */
@Component
public class Judge {

    static final int MAX_MEMORY_MB = 256;
    static final int COMPILE_MEMORY_MB = 512;
    static final int MIN_OUTPUT_BYTES = 64 * 1024;
    static final int MAX_OUTPUT_BYTES = 16 * 1024 * 1024;
    static final int MAX_MESSAGE_CHARS = 8 * 1024;

    private static final long NANOS_PER_MS = 1_000_000L;
    private static final long NANOS_PER_SECOND = 1_000_000_000L;
    private static final long COMPILE_CPU = 10 * NANOS_PER_SECOND;
    // Wall-clock limits stay below the 15s HTTP timeout.
    private static final long COMPILE_CLOCK = 12 * NANOS_PER_SECOND;
    private static final long MAX_CLOCK = 12 * NANOS_PER_SECOND;
    private static final List<String> ENV = List.of("PATH=/usr/bin:/bin");

    private final GoJudgeClient client;
    // Two 512MB compilations at once do not fit in the 1GB judge container.
    private final Semaphore compileSlot = new Semaphore(1, true);

    public Judge(GoJudgeClient client) {
        this.client = client;
    }

    /** @throws GoJudgeException if go-judge cannot be reached */
    public JudgeOutcome judge(Language language, String sourceCode, JudgeProblem problem, List<JudgeTestCase> tests) {
        if (tests.isEmpty()) {
            return JudgeOutcome.systemError(0, "Problem has no test cases");
        }
        LanguageProfile profile = LanguageProfile.of(language);
        GoJudgeResult compiled = compile(profile, sourceCode);
        String artifactId = compiled.cachedFileId(profile.artifact());
        try {
            if ("Internal Error".equals(compiled.status())) {
                return JudgeOutcome.systemError(tests.size(), "Judge failed while compiling");
            }
            if (!compiled.isAccepted()) {
                return new JudgeOutcome(Verdict.COMPILATION_ERROR, null, null, 0, tests.size(),
                        compileMessage(compiled), null);
            }
            if (artifactId == null) {
                return JudgeOutcome.systemError(tests.size(), "Judge did not return the compiled file");
            }
            return runTests(language, profile, artifactId, problem, tests);
        } finally {
            if (artifactId != null) {
                client.deleteFile(artifactId);
            }
        }
    }

    private GoJudgeResult compile(LanguageProfile profile, String sourceCode) {
        GoJudgeCommand command = new GoJudgeCommand(
                profile.compileArgs(),
                ENV,
                streams("", MIN_OUTPUT_BYTES),
                COMPILE_CPU,
                COMPILE_CLOCK,
                bytes(COMPILE_MEMORY_MB),
                profile.procLimit(),
                Map.of(profile.sourceFile(), GoJudgeCommand.CopyIn.content(sourceCode)),
                List.of("stdout", "stderr"),
                List.of(profile.artifact())
        );
        compileSlot.acquireUninterruptibly();
        try {
            return client.run(command);
        } finally {
            compileSlot.release();
        }
    }

    private JudgeOutcome runTests(Language language, LanguageProfile profile, String artifactId,
                                  JudgeProblem problem, List<JudgeTestCase> tests) {
        int memoryMb = Math.min(problem.memoryLimitMb(), MAX_MEMORY_MB);
        long cpuLimit = problem.timeLimitMs() * NANOS_PER_MS;
        long clockLimit = Math.min(cpuLimit + 2 * NANOS_PER_SECOND, MAX_CLOCK);

        int passed = 0;
        long maxTime = 0;
        long maxMemory = 0;
        for (JudgeTestCase test : tests) {
            int outputLimit = outputLimit(test.expectedOutput());
            GoJudgeResult result = client.run(new GoJudgeCommand(
                    profile.runArgs().apply(memoryMb),
                    ENV,
                    streams(test.input(), outputLimit),
                    cpuLimit,
                    clockLimit,
                    bytes(memoryMb),
                    profile.procLimit(),
                    Map.of(profile.artifact(), GoJudgeCommand.CopyIn.cached(artifactId)),
                    null,
                    null
            ));
            maxTime = Math.max(maxTime, result.time());
            maxMemory = Math.max(maxMemory, result.memory());

            Verdict verdict = verdictOf(language, result, test, outputLimit);
            if (verdict != Verdict.ACCEPTED) {
                return new JudgeOutcome(verdict, millis(maxTime), kilobytes(maxMemory), passed, tests.size(),
                        null, failureMessage(verdict, test, result));
            }
            passed++;
        }
        return new JudgeOutcome(Verdict.ACCEPTED, millis(maxTime), kilobytes(maxMemory), passed, tests.size(),
                null, null);
    }

    private static Verdict verdictOf(Language language, GoJudgeResult result, JudgeTestCase test, int outputLimit) {
        // go-judge may report a flood of output as a plain non-zero exit, so check the collected size too.
        if (result.output("stdout").getBytes(StandardCharsets.UTF_8).length > outputLimit) {
            return Verdict.OUTPUT_LIMIT_EXCEEDED;
        }
        String status = result.status() == null ? "" : result.status();
        return switch (status) {
            // Without the stdout stream an empty answer would match an empty expected output: never an AC.
            case GoJudgeResult.ACCEPTED -> !result.hasOutput("stdout")
                    ? Verdict.SYSTEM_ERROR
                    : OutputComparator.matches(result.output("stdout"), test.expectedOutput())
                    ? Verdict.ACCEPTED
                    : Verdict.WRONG_ANSWER;
            case "Time Limit Exceeded" -> Verdict.TIME_LIMIT_EXCEEDED;
            case "Memory Limit Exceeded" -> Verdict.MEMORY_LIMIT_EXCEEDED;
            case "Output Limit Exceeded" -> Verdict.OUTPUT_LIMIT_EXCEEDED;
            case "Nonzero Exit Status", "Signalled", "Dangerous Syscall" ->
                    language == Language.JAVA17 && result.output("stderr").contains("java.lang.OutOfMemoryError")
                            ? Verdict.MEMORY_LIMIT_EXCEEDED
                            : Verdict.RUNTIME_ERROR;
            case "File Error" -> hasFileError(result, "CollectSizeExceeded")
                    ? Verdict.OUTPUT_LIMIT_EXCEEDED
                    : Verdict.SYSTEM_ERROR;
            default -> Verdict.SYSTEM_ERROR;
        };
    }

    /** Never includes program output: a submission could print hidden test input to stderr. */
    private static String failureMessage(Verdict verdict, JudgeTestCase test, GoJudgeResult result) {
        return switch (verdict) {
            case RUNTIME_ERROR -> "Runtime error on test " + test.orderIndex()
                    + " (exit status " + result.exitStatus() + ")";
            case SYSTEM_ERROR -> "Judge failed on test " + test.orderIndex();
            default -> null;
        };
    }

    private static boolean hasFileError(GoJudgeResult result, String type) {
        return result.fileError() != null && result.fileError().stream().anyMatch(e -> type.equals(e.type()));
    }

    private static String compileMessage(GoJudgeResult result) {
        // PostgreSQL text columns cannot hold NUL characters.
        String message = (result.output("stderr") + result.output("stdout")).replace("\u0000", "").strip();
        if (!"Nonzero Exit Status".equals(result.status())) {
            message = ("Compilation stopped: " + result.status() + "\n" + message).strip();
        }
        return message.length() <= MAX_MESSAGE_CHARS
                ? message
                : message.substring(0, MAX_MESSAGE_CHARS) + "\n... (truncated)";
    }

    private static List<GoJudgeCommand.Stream> streams(String stdin, int outputLimit) {
        return List.of(
                GoJudgeCommand.Stream.input(stdin),
                GoJudgeCommand.Stream.collector("stdout", outputLimit),
                GoJudgeCommand.Stream.collector("stderr", MIN_OUTPUT_BYTES)
        );
    }

    private static int outputLimit(String expected) {
        long wanted = 2L * expected.getBytes(StandardCharsets.UTF_8).length + MIN_OUTPUT_BYTES;
        return (int) Math.min(wanted, MAX_OUTPUT_BYTES);
    }

    private static long bytes(int megabytes) {
        return megabytes * 1024L * 1024L;
    }

    private static int millis(long nanos) {
        return (int) ((nanos + NANOS_PER_MS - 1) / NANOS_PER_MS);
    }

    private static int kilobytes(long bytes) {
        return (int) (bytes / 1024);
    }
}
