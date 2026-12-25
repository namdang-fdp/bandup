package com.bandup.modules.vocabulary.policy;

import java.util.Collection;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/** Which words that a learner once missed are in what they wrote now. */
public final class ReusePolicy {
    private ReusePolicy() {}

    /**
     * Whole phrases in any case, without the article or "to" in front.
     *
     * <p>shortcut: another form of a word ("sorted waste") is not found, compare word stems when
     * learners ask for it.
     */
    public static List<String> reused(String answer, Collection<String> terms) {
        return terms.stream()
                .map(term -> term.toLowerCase(Locale.ROOT))
                .distinct()
                .filter(term -> contains(answer, term.replaceFirst("^(?:an?|the|to) ", "")))
                .toList();
    }

    private static boolean contains(String answer, String phrase) {
        return Pattern.compile(
                        "(?<![\\p{L}\\p{N}])" + Pattern.quote(phrase) + "(?![\\p{L}\\p{N}])",
                        Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE)
                .matcher(answer)
                .find();
    }
}
