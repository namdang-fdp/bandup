package com.bandup.modules.room.policy;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.function.Predicate;

/** Codes people read out to each other, so without letters that look or sound alike. */
public final class RoomCodePolicy {
    private static final String ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final int LENGTH = 8;
    private static final SecureRandom RANDOM = new SecureRandom();

    private RoomCodePolicy() {}

    public static String next() {
        return RANDOM.ints(LENGTH, 0, ALPHABET.length())
                .collect(
                        StringBuilder::new,
                        (code, i) -> code.append(ALPHABET.charAt(i)),
                        StringBuilder::append)
                .toString();
    }

    /** The unique index decides if two rooms ever draw the same one. */
    public static String free(Predicate<String> taken) {
        String code = next();
        while (taken.test(code)) code = next();
        return code;
    }

    /** As typed: any case, with the dash the page shows in the middle or with spaces. */
    public static String clean(String typed) {
        return typed.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
    }
}
