package com.codearena.modules.match.room;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.Random;

/**
 * Generates 6-character room codes (api-contract 7.3.1) with {@link SecureRandom}, so a code cannot be
 * predicted from the codes seen before.
 *
 * <p>Alphabet: upper-case letters and digits without the look-alikes {@code 0/O} and {@code 1/I}, i.e. 32
 * symbols → 32<sup>6</sup> ≈ 1.07 billion codes. Uniqueness is checked by the caller against
 * {@code private_rooms.room_code} ({@code UNIQUE}); a collision just draws again.
 */
@Component
public class RoomCodeGenerator {

    public static final int CODE_LENGTH = 6;
    static final String ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final Random random;

    @Autowired
    public RoomCodeGenerator() {
        this(new SecureRandom());
    }

    RoomCodeGenerator(Random random) {
        this.random = random;
    }

    public String next() {
        char[] code = new char[CODE_LENGTH];
        for (int i = 0; i < CODE_LENGTH; i++) {
            code[i] = ALPHABET.charAt(random.nextInt(ALPHABET.length()));
        }
        return new String(code);
    }

    /**
     * Canonical form of a code typed by a user: trimmed and upper-cased ({@code " a3b7k9"} → {@code "A3B7K9"}).
     * Look-alike characters are not mapped: {@code "O"} never appears in a generated code, so a code containing
     * it simply does not exist.
     */
    public static String normalize(String code) {
        return code == null ? "" : code.trim().toUpperCase(Locale.ROOT);
    }
}
