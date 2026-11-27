package com.codearena;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class CodeArenaApplicationTests {

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void contextLoadsAndPasswordEncoderUsesBcryptCostTen() {
        String encoded = passwordEncoder.encode("CodeArena123");
        assertThat(encoded).startsWith("$2a$10$");
        assertThat(passwordEncoder.matches("CodeArena123", encoded)).isTrue();
    }
}

