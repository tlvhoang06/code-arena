package com.codearena.modules.submission.judge;

/** Compares program output ignoring line-ending style, trailing blanks per line and trailing empty lines. */
final class OutputComparator {

    private OutputComparator() {
    }

    static boolean matches(String actual, String expected) {
        return normalize(actual).equals(normalize(expected));
    }

    private static String normalize(String text) {
        StringBuilder result = new StringBuilder(text.length());
        for (String line : text.split("\n", -1)) {
            result.append(line.stripTrailing()).append('\n');
        }
        int end = result.length();
        while (end > 0 && result.charAt(end - 1) == '\n') {
            end--;
        }
        return result.substring(0, end);
    }
}
