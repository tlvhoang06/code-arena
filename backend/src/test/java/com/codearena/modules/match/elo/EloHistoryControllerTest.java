package com.codearena.modules.match.elo;

import com.codearena.common.api.ApiException;
import com.codearena.common.api.PageResponse;
import com.codearena.modules.auth.UserPrincipal;
import com.codearena.modules.match.elo.dto.EloHistoryItemResponse;
import com.codearena.modules.user.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.util.List;

import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * {@code GET /api/users/me/elo-history} with the real security chain and Jackson setup (api-contract 7.2.6).
 */
@SpringBootTest(properties = {
        "app.matchmaking.scheduler.enabled=false",
        "app.match.scheduler.enabled=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EloHistoryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private EloHistoryService eloHistoryService;

    @Test
    void returnsTheContractShapeForTheCurrentUser() throws Exception {
        UserPrincipal coder = new UserPrincipal(1L, "coder_a", UserRole.CODER);
        when(eloHistoryService.historyOf(1L, 0, 20, null)).thenReturn(new PageResponse<>(
                List.of(new EloHistoryItemResponse(10L, 42L, 1350, 1363, 13, Instant.parse("2026-11-30T05:52:00Z"))),
                0, 20, 25, 2));

        mockMvc.perform(get("/api/users/me/elo-history").with(authentication(
                        UsernamePasswordAuthenticationToken.authenticated(coder, null, coder.getAuthorities()))))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {"content":[{"id":10,"matchId":42,"eloBefore":1350,"eloAfter":1363,"eloDelta":13,
                                     "createdAt":"2026-11-30T05:52:00Z"}],
                         "page":0,"size":20,"totalElements":25,"totalPages":2}
                        """, true));
    }

    @Test
    void passesPagingAndSortThrough() throws Exception {
        when(eloHistoryService.historyOf(2L, 1, 5, "eloDelta,asc"))
                .thenReturn(new PageResponse<>(List.of(), 1, 5, 5, 1));

        mockMvc.perform(get("/api/users/me/elo-history").param("page", "1").param("size", "5")
                        .param("sort", "eloDelta,asc").with(user("2")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.content").isEmpty());
    }

    @Test
    void unsupportedSortIsA400() throws Exception {
        when(eloHistoryService.historyOf(1L, 0, 20, "userId"))
                .thenThrow(ApiException.badRequest("Unsupported sort property: userId"));

        mockMvc.perform(get("/api/users/me/elo-history").param("sort", "userId").with(user("1")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Unsupported sort property: userId"));
    }

    @Test
    void requiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/users/me/elo-history")).andExpect(status().isUnauthorized());
        verifyNoInteractions(eloHistoryService);
    }
}
