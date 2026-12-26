package com.bandup.modules.community.policy;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/** Text without accents, for searching and for addresses. "Từ vựng" is found as "tu vung". */
public final class SearchTextPolicy {
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");
    private static final Pattern OTHER = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final Pattern NOT_IN_ADDRESS = Pattern.compile("[^a-z0-9]+");
    private static final int MAX_SLUG = 80;
    public static final int WORDS = 6;

    /** Matches everything. */
    public static final List<String> NO_WORDS = Collections.nCopies(WORDS, "");

    private SearchTextPolicy() {}

    /** Small letters and digits with one space between words. */
    public static String fold(String text) {
        String plain =
                MARKS.matcher(Normalizer.normalize(text, Normalizer.Form.NFD)).replaceAll("");
        // The one Vietnamese letter that is not a letter with a mark.
        plain = plain.replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT);
        return OTHER.matcher(plain).replaceAll(" ").strip();
    }

    /** The first six different words, which must all be there. Missing ones are empty. */
    public static List<String> words(String query) {
        return Stream.concat(Arrays.stream(fold(query).split(" ")).distinct(), NO_WORDS.stream())
                .limit(WORDS)
                .toList();
    }

    /** Never empty; a title without a Latin letter or digit gets {@code fallback}. */
    public static String slug(String title, String fallback) {
        String slug = NOT_IN_ADDRESS.matcher(fold(title)).replaceAll("-");
        if (slug.length() > MAX_SLUG) {
            int end = slug.lastIndexOf('-', MAX_SLUG);
            slug = slug.substring(0, end > 0 ? end : MAX_SLUG);
        }
        slug = slug.replaceAll("^-+|-+$", "");
        return slug.isEmpty() ? fallback : slug;
    }
}
