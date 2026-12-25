package com.bandup.modules.practice.policy;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

/** When two typed texts count as the same: case, accents, punctuation and spacing do not matter. */
public final class TextPolicy {
    private TextPolicy() {}

    /** Hyphens separate words, so well-known equals well known. */
    public static List<String> words(String text) {
        return Arrays.stream(text.split("[\\s\\p{Z}\\p{Pd}]+"))
                .filter(word -> !normalize(word).isEmpty())
                .toList();
    }

    /** Empty when nothing but punctuation is left. */
    public static String normalize(String text) {
        if (text == null) return "";
        return Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                // A time may be written 9:30 or 9.30.
                .replaceAll("(?<=\\d):(?=\\d)", ".")
                // A dot before a digit is a decimal point, so 3.5 is not 35.
                .replaceAll("\\.(?!\\d)|(?<=\\p{L})\\.", "")
                .replaceAll("[^\\p{L}\\p{Nd}.\\s\\p{Z}]", "")
                .replaceAll("[\\s\\p{Z}]+", " ")
                .strip();
    }
}
