package com.bandup.modules.content.catalog.policy;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.Option;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * When two questions are the same: equal words in the question and in its options, whatever their
 * order, case and punctuation. A question somebody rewrote is another question.
 */
@NoArgsConstructor(access = AccessLevel.PRIVATE)
public final class QuestionPrintPolicy {
    /** Raise it when the rules change; QuestionPrintJob then prints every test again. */
    public static final int VERSION = 1;

    /** Shorter ones, like "Choose A or B", say nothing. */
    private static final int SHORTEST = 15;

    public static Set<UUID> prints(SaveTestRequest test) {
        Set<UUID> prints = new HashSet<>();
        for (var section : test.sections())
            for (var group : section.groups()) {
                var shared = group.content();
                for (var question : group.questions())
                    add(
                            prints,
                            question.number(),
                            question.prompt().text(),
                            texts(question.prompt().options(), SaveTestRequest.Option::text),
                            shared == null ? null : shared.text(),
                            shared == null
                                    ? List.of()
                                    : texts(shared.options(), SaveTestRequest.Option::text));
            }
        return prints;
    }

    /**
     * The tests learners need not see: all their questions are in another one. Of two with the same
     * questions the one published first stays.
     *
     * @param oldestFirst the ids in the order they were published
     * @param prints by test id; a test without prints is never repeated
     */
    public static Set<UUID> repeated(List<UUID> oldestFirst, Map<UUID, Set<UUID>> prints) {
        Set<UUID> repeated = new HashSet<>();
        for (int i = 0; i < oldestFirst.size(); i++) {
            var own = prints.getOrDefault(oldestFirst.get(i), Set.of());
            if (own.isEmpty()) continue;
            for (int j = 0; j < oldestFirst.size(); j++) {
                var other = prints.getOrDefault(oldestFirst.get(j), Set.of());
                if (i != j
                        && (other.size() > own.size() || (other.size() == own.size() && j < i))
                        && other.containsAll(own)) {
                    repeated.add(oldestFirst.get(i));
                    break;
                }
            }
        }
        return repeated;
    }

    public static Set<UUID> prints(ExamTest test) {
        Set<UUID> prints = new HashSet<>();
        for (var section : test.getSections())
            for (var group : section.getGroups()) {
                var shared = group.getContent();
                for (var question : group.getQuestions()) {
                    var prompt = question.getPrompt();
                    add(
                            prints,
                            question.getNumber(),
                            prompt == null ? null : prompt.text(),
                            prompt == null ? List.of() : texts(prompt.options(), Option::text),
                            shared == null ? null : shared.text(),
                            shared == null ? List.of() : texts(shared.options(), Option::text));
                }
            }
        return prints;
    }

    private static <T> List<String> texts(List<T> options, Function<T, String> text) {
        return options == null
                ? List.of()
                : options.stream().map(text).filter(Objects::nonNull).toList();
    }

    private static void add(
            Set<UUID> prints,
            int number,
            String text,
            List<String> own,
            String shared,
            List<String> sharedOptions) {
        String stem = words(text);
        // A gap in a shared text: only its number tells it from the other gaps.
        if (stem.isEmpty() && !words(shared).isEmpty()) stem = words(shared) + number;
        String options =
                (own.isEmpty() ? sharedOptions : own)
                        .stream()
                                .map(QuestionPrintPolicy::words)
                                .sorted()
                                .collect(Collectors.joining("|"));
        if (stem.length() + options.length() >= SHORTEST) prints.add(hash(stem + "|" + options));
    }

    private static String words(String text) {
        return text == null
                ? ""
                : Normalizer.normalize(text, Normalizer.Form.NFKC)
                        .toLowerCase(Locale.ROOT)
                        .replaceAll("[^\\p{L}\\p{M}\\p{N}]", "");
    }

    /** Half of a SHA-256: enough to tell all questions apart, and the size of a uuid column. */
    private static UUID hash(String words) {
        try {
            var bytes =
                    ByteBuffer.wrap(
                            MessageDigest.getInstance("SHA-256")
                                    .digest(words.getBytes(StandardCharsets.UTF_8)));
            return new UUID(bytes.getLong(), bytes.getLong());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
