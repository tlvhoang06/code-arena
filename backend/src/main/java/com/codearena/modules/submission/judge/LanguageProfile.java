package com.codearena.modules.submission.judge;

import com.codearena.modules.submission.domain.Language;

import java.util.List;
import java.util.function.IntFunction;

/**
 * Fixed file names and command lines per language. Nothing here is built from user input.
 *
 * @param sourceFile file the submitted code is written to
 * @param artifact   file produced by the compile step and reused for every test case
 * @param runArgs    run command for a given memory limit in MB
 */
record LanguageProfile(
        String sourceFile,
        String artifact,
        List<String> compileArgs,
        IntFunction<List<String>> runArgs,
        int procLimit
) {

    private static final LanguageProfile CPP17 = new LanguageProfile(
            "main.cpp",
            "main",
            List.of("/usr/bin/g++", "-std=c++17", "-O2", "-o", "main", "main.cpp"),
            memoryMb -> List.of("main"),
            50
    );

    // jar writes its temp file to /tmp by default and cannot move it into /w inside the sandbox.
    private static final LanguageProfile JAVA17 = new LanguageProfile(
            "Main.java",
            "Main.jar",
            List.of("/bin/sh", "-c", "javac -J-Xmx256m -encoding UTF-8 Main.java "
                    + "&& jar -J-Djava.io.tmpdir=/w cfe Main.jar Main *.class"),
            memoryMb -> List.of("/usr/bin/java", "-XX:+UseSerialGC",
                    "-Xmx" + Math.max(16, memoryMb * 3 / 4) + "m", "-jar", "Main.jar"),
            128
    );

    // "Compiling" Python only checks the syntax; the source itself is the cached artifact.
    private static final LanguageProfile PYTHON3 = new LanguageProfile(
            "main.py",
            "main.py",
            List.of("/usr/bin/python3", "-c",
                    "import py_compile; py_compile.compile('main.py', doraise=True)"),
            memoryMb -> List.of("/usr/bin/python3", "main.py"),
            50
    );

    static LanguageProfile of(Language language) {
        return switch (language) {
            case CPP17 -> CPP17;
            case JAVA17 -> JAVA17;
            case PYTHON3 -> PYTHON3;
        };
    }
}
