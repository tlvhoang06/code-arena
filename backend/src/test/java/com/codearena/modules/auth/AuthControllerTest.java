package com.codearena.modules.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.codearena.modules.user.User;
import com.codearena.modules.user.UserRepository;
import com.codearena.modules.user.UserRole;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
    }

    @Test
    void registerCreatesCoderHashesPasswordAndReturns201() throws Exception {
        String body = """
                {
                  "username": "coder_a",
                  "email": "Coder_A@Example.com",
                  "password": "Secure123",
                  "displayName": "Coder A"
                }
                """;

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").isNumber())
                .andExpect(jsonPath("$.username").value("coder_a"))
                .andExpect(jsonPath("$.email").value("coder_a@example.com"))
                .andExpect(jsonPath("$.displayName").value("Coder A"))
                .andExpect(jsonPath("$.role").value("CODER"))
                .andExpect(jsonPath("$.eloRating").value(1200))
                .andExpect(jsonPath("$.rankTitle").value("Newbie"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty());

        User saved = userRepository.findByUsername("coder_a").orElseThrow();
        assertThat(saved.getPasswordHash()).startsWith("$2a$10$");
        assertThat(passwordEncoder.matches("Secure123", saved.getPasswordHash())).isTrue();
    }

    @Test
    void registerRejectsInvalidPayloadsWith400() throws Exception {
        String missingDigitPassword = """
                {
                  "username": "coder_b",
                  "email": "coder_b@example.com",
                  "password": "NoDigitsHere",
                  "displayName": "Coder B"
                }
                """;

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(missingDigitPassword))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.path").value("/api/auth/register"))
                .andExpect(jsonPath("$.message", containsString("digit")));

        String shortPassword = """
                {
                  "username": "coder_c",
                  "email": "not-an-email",
                  "password": "Ab1",
                  "displayName": "Coder C"
                }
                """;

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(shortPassword))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void registerRejectsDuplicateUsernameAndEmailWith409() throws Exception {
        saveUser("coder_dup", "dup@example.com", "Secure123", UserRole.CODER, false, null);

        String duplicateUsername = """
                {
                  "username": "coder_dup",
                  "email": "other@example.com",
                  "password": "Secure123",
                  "displayName": "Duplicate"
                }
                """;

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(duplicateUsername))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));

        String duplicateEmail = """
                {
                  "username": "another_user",
                  "email": "DUP@example.com",
                  "password": "Secure123",
                  "displayName": "Duplicate Email"
                }
                """;

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(duplicateEmail))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void loginReturnsJwtAndRejectsBadCredentialsWith401() throws Exception {
        saveUser("coder_login", "login@example.com", "Secure123", UserRole.CODER, false, null);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "coder_login",
                                  "password": "Secure123"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.user.username").value("coder_login"))
                .andExpect(jsonPath("$.user.role").value("CODER"))
                .andExpect(jsonPath("$.user.eloRating").value(1200))
                .andExpect(jsonPath("$.user.rankTitle").value("Newbie"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "coder_login",
                                  "password": "WrongPassword1"
                                }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "missing_user",
                                  "password": "Secure123"
                                }
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void loginRejectsLockedAccountWith403AfterPasswordCheck() throws Exception {
        saveUser("locked_user", "locked@example.com", "CodeArena123", UserRole.CODER, true, "Multiple violations");

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "locked_user",
                                  "password": "CodeArena123"
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.message").value("Account is locked: Multiple violations"));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "locked_user",
                                  "password": "WrongPassword1"
                                }
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void logoutRequiresJwtBlacklistsTokenAndBlocksSubsequentRequests() throws Exception {
        mockMvc.perform(post("/api/auth/logout"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));

        mockMvc.perform(get("/api/test-rbac/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Invalid or expired token"));

        saveUser("coder_logout", "logout@example.com", "Secure123", UserRole.CODER, false, null);
        String token = loginAndGetToken("coder_logout", "Secure123");

        mockMvc.perform(get("/api/test-rbac/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(content().string("coder_logout"));

        mockMvc.perform(post("/api/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Logged out successfully"));

        mockMvc.perform(get("/api/test-rbac/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.message").value("Token has been revoked"));

        mockMvc.perform(post("/api/auth/logout")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void midSessionAccountLockImmediatelyBlocksExistingValidJwtWith403() throws Exception {
        User user = saveUser("coder_lock_live", "live@example.com", "Secure123", UserRole.CODER, false, null);
        String token = loginAndGetToken("coder_lock_live", "Secure123");

        mockMvc.perform(get("/api/test-rbac/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk());

        user.setLocked(true);
        user.setLockedReason("Cheating detected");
        userRepository.saveAndFlush(user);

        mockMvc.perform(get("/api/test-rbac/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.message").value("Account is locked: Cheating detected"));
    }

    @Test
    void rbacEnforcesAuthoritiesAcrossRoles() throws Exception {
        saveUser("rbac_coder", "rbac_coder@example.com", "Secure123", UserRole.CODER, false, null);
        saveUser("rbac_setter", "rbac_setter@example.com", "Secure123", UserRole.SETTER, false, null);
        saveUser("rbac_admin", "rbac_admin@example.com", "Secure123", UserRole.ADMIN, false, null);

        String coderToken = loginAndGetToken("rbac_coder", "Secure123");
        String setterToken = loginAndGetToken("rbac_setter", "Secure123");
        String adminToken = loginAndGetToken("rbac_admin", "Secure123");

        mockMvc.perform(get("/api/test-rbac/setter")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));

        mockMvc.perform(get("/api/test-rbac/admin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + coderToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/test-rbac/setter")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setterToken))
                .andExpect(status().isOk())
                .andExpect(content().string("setter-ok"));

        mockMvc.perform(get("/api/test-rbac/admin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + setterToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/test-rbac/admin")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(content().string("admin-ok"));
    }

    private User saveUser(
            String username,
            String email,
            String rawPassword,
            UserRole role,
            boolean locked,
            String lockedReason
    ) {
        User user = new User();
        user.setUsername(username);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setDisplayName(username);
        user.setRole(role);
        user.setEloRating(1200);
        user.setRankTitle("Newbie");
        user.setLocked(locked);
        user.setLockedReason(lockedReason);
        return userRepository.saveAndFlush(user);
    }

    private String loginAndGetToken(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "username": "%s",
                                  "password": "%s"
                                }
                                """.formatted(username, password)))
                .andExpect(status().isOk())
                .andReturn();

        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsString());
        return json.get("accessToken").asText();
    }

    @TestConfiguration
    static class RbacTestConfig {

        @Bean
        RbacTestController rbacTestController() {
            return new RbacTestController();
        }
    }

    @RestController
    @RequestMapping("/api/test-rbac")
    static class RbacTestController {

        @GetMapping("/me")
        String me(org.springframework.security.core.Authentication authentication) {
            return authentication.getName();
        }

        @GetMapping("/setter")
        @PreAuthorize("hasAnyRole('SETTER', 'ADMIN')")
        String setterOrAdmin() {
            return "setter-ok";
        }

        @GetMapping("/admin")
        @PreAuthorize("hasRole('ADMIN')")
        String adminOnly() {
            return "admin-ok";
        }
    }
}
