package com.bandup.modules.content.generation.policy;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.entity.Option;
import com.bandup.modules.content.catalog.entity.TestContent;
import com.bandup.modules.content.generation.entity.GeneratedPart;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** What AI gets to see of a published test, and whether it copied from it. */
@NoArgsConstructor(access = AccessLevel.PRIVATE)
public class SamplePolicy {
    /** Set phrases of an exam are shorter. */
    private static final int COPIED_WORDS = 12;

    private static final int MAX_LENGTH = 40_000;
    private static final Pattern NO_WORD = Pattern.compile("[^\\p{L}\\p{N}]+");

    /** Without instructions: they read the same in every test. */
    public static String text(TestContent.Section section) {
        List<String> texts = new ArrayList<>();
        texts.add(section.title());
        if (section.content() != null) {
            texts.add(section.content().passage());
            texts.add(section.content().transcript());
        }
        for (var group : section.groups()) {
            if (group.content() != null) {
                texts.add(group.content().text());
                texts.add(group.content().transcript());
                texts.addAll(options(group.content().options()));
            }
            for (var question : group.questions()) {
                texts.add(question.prompt().text());
                texts.addAll(options(question.prompt().options()));
            }
        }
        String all =
                texts.stream()
                        .filter(text -> text != null && !text.isBlank())
                        .collect(Collectors.joining("\n"));
        return all.length() > MAX_LENGTH ? all.substring(0, MAX_LENGTH) : all;
    }

    private static List<String> options(List<Option> options) {
        return options == null
                ? List.of()
                : options.stream().map(option -> option.key() + ". " + option.text()).toList();
    }

    /** Is any text of the new part, taken alone, word for word in a sample for a long stretch? */
    public static boolean copied(GeneratedPart part, List<String> samples) {
        Set<String> known = new HashSet<>();
        for (String sample : samples) runs(sample).forEach(known::add);
        return texts(part).flatMap(SamplePolicy::runs).anyMatch(known::contains);
    }

    private static Stream<String> texts(GeneratedPart part) {
        var section = part.section();
        var texts =
                Stream.<Stream<String>>builder()
                        .add(Stream.ofNullable(section.title()))
                        .add(
                                part.scripts().stream()
                                        .map(script ->
                                                script.stream()
                                                        .map(GeneratedPart.Turn::text)
                                                        .collect(Collectors.joining(" "))));
        if (section.content() != null) texts.add(Stream.ofNullable(section.content().passage()));
        for (var group : section.groups()) {
            if (group.content() != null) {
                texts.add(Stream.ofNullable(group.content().text()));
                texts.add(texts(group.content().options()));
            }
            for (var question : group.questions()) {
                texts.add(Stream.ofNullable(question.prompt().text()));
                texts.add(texts(question.prompt().options()));
            }
        }
        return texts.build().flatMap(s -> s);
    }

    private static Stream<String> texts(List<SaveTestRequest.Option> options) {
        return options == null
                ? Stream.of()
                : options.stream().map(SaveTestRequest.Option::text).filter(Objects::nonNull);
    }

    private static Stream<String> runs(String text) {
        String[] words =
                NO_WORD.splitAsStream(
                                Normalizer.normalize(text, Normalizer.Form.NFKC)
                                        .toLowerCase(Locale.ROOT))
                        .filter(word -> !word.isEmpty())
                        .toArray(String[]::new);
        return Stream.iterate(0, i -> i + COPIED_WORDS <= words.length, i -> i + 1)
                .map(i -> String.join(" ", List.of(words).subList(i, i + COPIED_WORDS)));
    }
}
