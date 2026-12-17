package com.codearena.modules.match.room;

import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.Random;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class RoomCodeGeneratorTest {

    @Test
    void alphabetHasNoLookAlikeCharacters() {
        assertThat(RoomCodeGenerator.ALPHABET).hasSize(32).doesNotContain("0", "O", "1", "I");
        assertThat(RoomCodeGenerator.ALPHABET.chars().distinct().count()).isEqualTo(32);
    }

    @Test
    void codesAreSixCharactersOfTheAlphabet() {
        RoomCodeGenerator generator = new RoomCodeGenerator();
        Set<String> codes = new HashSet<>();
        for (int i = 0; i < 2000; i++) {
            String code = generator.next();
            assertThat(code).matches("[A-HJ-NP-Z2-9]{6}");
            codes.add(code);
        }
        // 32^6 ≈ 1.07e9 codes: 2000 draws virtually never collide.
        assertThat(codes).hasSizeGreaterThan(1990);
    }

    @Test
    void eachPositionIsDrawnFromTheWholeAlphabet() {
        Random sequence = new Random() {
            private int next;

            @Override
            public int nextInt(int bound) {
                return next++ % bound;
            }
        };
        RoomCodeGenerator generator = new RoomCodeGenerator(sequence);

        assertThat(generator.next()).isEqualTo("ABCDEF");
        assertThat(generator.next()).isEqualTo("GHJKLM");
    }

    @Test
    void normalizeTrimsAndUpperCases() {
        assertThat(RoomCodeGenerator.normalize(" a3b7k9 ")).isEqualTo("A3B7K9");
        assertThat(RoomCodeGenerator.normalize(null)).isEmpty();
    }
}
