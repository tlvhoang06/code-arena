package com.codearena.modules.problem.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.codearena.modules.problem.Problem;
import com.codearena.modules.problem.ProblemDifficulty;
import com.codearena.modules.problem.ProblemStatus;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;

class ProblemDtoSerializationTest {

    private final ObjectMapper objectMapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

    @Test
    void testCaseDtosPreserveIsSampleFieldName() throws Exception {
        TestCaseInput input = objectMapper.readValue(
                """
                {
                  "orderIndex": 1,
                  "inputData": "1 2",
                  "expectedOutput": "3",
                  "isSample": true,
                  "points": 10
                }
                """,
                TestCaseInput.class
        );
        assertThat(input.isSample()).isTrue();

        SampleTestCaseResponse sample = new SampleTestCaseResponse(1L, 1, "1 2", "3", true, 10);
        JsonNode sampleJson = objectMapper.readTree(objectMapper.writeValueAsString(sample));
        assertThat(sampleJson.has("isSample")).isTrue();
        assertThat(sampleJson.has("sample")).isFalse();
        assertThat(sampleJson.get("isSample").asBoolean()).isTrue();

        AddedTestCaseResponse added = new AddedTestCaseResponse(
                10L, 1, false, 10, Instant.parse("2026-11-30T05:22:00Z"));
        JsonNode addedJson = objectMapper.readTree(objectMapper.writeValueAsString(added));
        assertThat(addedJson.has("isSample")).isTrue();
        assertThat(addedJson.has("sample")).isFalse();
        assertThat(addedJson.get("isSample").asBoolean()).isFalse();
    }

    @Test
    void problemDetailOmitsSampleTestCasesOnlyWhenNull() throws Exception {
        Problem problem = new Problem();
        problem.setSlug("two-sum");
        problem.setTitle("Two Sum");
        problem.setDescription("Desc");
        problem.setDifficulty(ProblemDifficulty.EASY);
        problem.setStatus(ProblemStatus.DRAFT);
        problem.setAuthorId(10L);
        problem.setEditorial("Use hash map");

        JsonNode createdJson = objectMapper.readTree(
                objectMapper.writeValueAsString(ProblemDetailResponse.withoutSamples(problem)));
        assertThat(createdJson.has("sampleTestCases")).isFalse();
        assertThat(createdJson.has("editorial")).isFalse();
        assertThat(createdJson.has("testCaseCount")).isFalse();
        assertThat(createdJson.has("maxOrderIndex")).isFalse();

        JsonNode detailJson = objectMapper.readTree(
                objectMapper.writeValueAsString(ProblemDetailResponse.withSamples(problem, List.of())));
        assertThat(detailJson.has("sampleTestCases")).isTrue();
        assertThat(detailJson.get("sampleTestCases")).isEmpty();
        assertThat(detailJson.has("editorial")).isFalse();

        JsonNode authorJson = objectMapper.readTree(
                objectMapper.writeValueAsString(
                        ProblemDetailResponse.withAuthorDetails(problem, List.of(), 5L, 5)));
        assertThat(authorJson.get("editorial").asText()).isEqualTo("Use hash map");
        assertThat(authorJson.get("testCaseCount").asLong()).isEqualTo(5L);
        assertThat(authorJson.get("maxOrderIndex").asInt()).isEqualTo(5);
    }
}
