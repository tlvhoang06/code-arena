package com.codearena.modules.submission.judge;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;
import java.util.Map;

/**
 * One entry of {@code POST /run}. Times are nanoseconds, memory is bytes.
 * {@code copyIn} deliberately has no {@code src} form, which would read files of the go-judge container.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record GoJudgeCommand(
        List<String> args,
        List<String> env,
        List<Stream> files,
        long cpuLimit,
        long clockLimit,
        long memoryLimit,
        int procLimit,
        Map<String, CopyIn> copyIn,
        List<String> copyOut,
        List<String> copyOutCached
) {

    /** stdin ({@code content}) or a size-capped stdout/stderr collector ({@code name}, {@code max}). */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Stream(String content, String name, Integer max) {
        public static Stream input(String content) {
            return new Stream(content, null, null);
        }

        public static Stream collector(String name, int max) {
            return new Stream(null, name, max);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record CopyIn(String content, String fileId) {
        public static CopyIn content(String content) {
            return new CopyIn(content, null);
        }

        public static CopyIn cached(String fileId) {
            return new CopyIn(null, fileId);
        }
    }
}
