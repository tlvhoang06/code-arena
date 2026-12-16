package com.codearena.modules.submission.judge;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;
import java.util.Map;

/** One entry of the {@code POST /run} response. {@code time} is CPU nanoseconds, {@code memory} bytes. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GoJudgeResult(
        String status,
        int exitStatus,
        String error,
        long time,
        long memory,
        Map<String, String> files,
        Map<String, String> fileIds,
        List<FileError> fileError
) {

    public static final String ACCEPTED = "Accepted";

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record FileError(String name, String type, String message) {
    }

    public boolean isAccepted() {
        return ACCEPTED.equals(status);
    }

    /** go-judge always lists a collected stream, even an empty one, so a missing one means a broken answer. */
    public boolean hasOutput(String name) {
        return files != null && files.containsKey(name);
    }

    public String output(String name) {
        return files == null ? "" : files.getOrDefault(name, "");
    }

    public String cachedFileId(String name) {
        return fileIds == null ? null : fileIds.get(name);
    }
}
