package com.codearena.modules.user.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.codearena.modules.user.UserRole;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class UserDtoSerializationTest {

    private final ObjectMapper objectMapper = new ObjectMapper()
            .registerModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);

    @Test
    void userProfileResponsePreservesIsLockedFieldName() throws Exception {
        UserProfileResponse dto = new UserProfileResponse(
                1L,
                "coder_a",
                "coder_a@example.com",
                "Coder A",
                null,
                UserRole.CODER,
                1350,
                "Apprentice",
                12,
                5,
                3,
                true,
                "Spam",
                Instant.parse("2026-10-01T00:00:00Z"),
                Instant.parse("2026-11-30T05:00:00Z")
        );

        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(dto));
        assertThat(json.has("isLocked")).isTrue();
        assertThat(json.has("locked")).isFalse();
        assertThat(json.get("isLocked").asBoolean()).isTrue();
    }

    @Test
    void updateUserStatusRequestAndResponsePreserveIsLockedFieldName() throws Exception {
        UpdateUserStatusRequest request = objectMapper.readValue(
                """
                {
                  "isLocked": true,
                  "lockedReason": "Violation"
                }
                """,
                UpdateUserStatusRequest.class
        );
        assertThat(request.isLocked()).isTrue();
        assertThat(request.lockedReason()).isEqualTo("Violation");

        UserStatusResponse response = new UserStatusResponse(
                5L,
                "bad_user",
                true,
                "Violation",
                Instant.parse("2026-11-30T05:22:00Z")
        );
        JsonNode json = objectMapper.readTree(objectMapper.writeValueAsString(response));
        assertThat(json.has("isLocked")).isTrue();
        assertThat(json.has("locked")).isFalse();
        assertThat(json.get("isLocked").asBoolean()).isTrue();
    }
}
