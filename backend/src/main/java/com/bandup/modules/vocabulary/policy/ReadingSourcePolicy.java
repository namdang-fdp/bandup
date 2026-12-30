package com.bandup.modules.vocabulary.policy;

import com.bandup.modules.content.api.dto.TestName;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/** Reads which passage a deck is about from its source, such as "Book 18 Test 1 – P1". */
public final class ReadingSourcePolicy {
    private static final Pattern SOURCE =
            Pattern.compile("(?U)^(\\S.*?)\\s*\\p{Pd}\\s*P(\\d{1,2})$");
    private static final Pattern NOT_NAMING = Pattern.compile("(?U)\\b(ielts|reading)\\b");

    private ReadingSourcePolicy() {}

    public record Reading(String test, String partCode) {}

    /** Empty for a source that names no passage. */
    public static Optional<Reading> read(String source) {
        var match = SOURCE.matcher(source.strip());
        return match.matches()
                ? Optional.of(new Reading(match.group(1), "READING_PASSAGE_" + match.group(2)))
                : Optional.empty();
    }

    /** The newest version of the only test with this name. Empty when several tests share it. */
    public static Optional<TestName> find(String name, List<TestName> tests) {
        var wanted = plain(name);
        var same = tests.stream().filter(test -> plain(test.title()).equals(wanted)).toList();
        return same.stream().map(TestName::origin).distinct().count() == 1
                ? Optional.of(same.getLast())
                : Optional.empty();
    }

    static String plain(String name) {
        var letters =
                Normalizer.normalize(name, Normalizer.Form.NFC)
                        .toLowerCase(Locale.ROOT)
                        .replaceAll("\\p{Pd}", " ");
        return NOT_NAMING.matcher(letters).replaceAll(" ").replaceAll("(?U)\\s+", " ").strip();
    }
}
