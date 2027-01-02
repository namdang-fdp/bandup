package com.bandup.modules.content.generation.policy;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Explanation;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Group;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Option;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Prompt;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Question;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Section;
import com.bandup.modules.content.catalog.enumType.QuestionType;

import lombok.AccessLevel;
import lombok.NoArgsConstructor;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Models put the right answer behind the same few letters. This gives every option of a multiple
 * choice question a new letter, and changes the answers and the explanations with it. In other
 * questions the order of the options means something, or gives nothing away.
 */
@NoArgsConstructor(access = AccessLevel.PRIVATE)
public class ShufflePolicy {
    private static final Set<QuestionType> SHUFFLED =
            Set.of(QuestionType.MCQ_SINGLE, QuestionType.MULTI_RESPONSE);

    /**
     * An option in an explanation: [[B]] as we asked for, or a letter right after a word that says
     * so. A bare letter may be an article.
     */
    private static final Pattern NAMED =
            Pattern.compile(
                    "\\[\\[\\s*([^\\[\\]]{1,20}?)\\s*]]"
                            + "|(?<=\\b(?i:options?|answers?|choices?|phương án|đáp án|lựa chọn) )([A-L])\\b",
                    Pattern.UNICODE_CHARACTER_CLASS);

    /** "Both A and C", "None of the above". */
    private static final Pattern REFERS =
            Pattern.compile("\\b(?i:above|below)\\b|\\b[A-L] (?i:and|or|nor) [A-L]\\b");

    /** The same generation always gives the same order, however often its job runs. */
    public static Section shuffle(Section section, UUID generationId) {
        // One for all questions: generators with neighbouring seeds give nearly the same order.
        var random =
                new Random(
                        generationId.getMostSignificantBits()
                                ^ generationId.getLeastSignificantBits());
        return new Section(
                section.partCode(),
                section.title(),
                section.instructions(),
                section.durationSeconds(),
                section.content(),
                section.media(),
                section.groups().stream().map(group -> shuffle(group, random)).toList(),
                section.topic());
    }

    private static Group shuffle(Group group, Random random) {
        return new Group(
                group.questionType(),
                group.instructions(),
                group.content(),
                group.media(),
                group.questions().stream()
                        .map(question ->
                                rename(
                                        question,
                                        SHUFFLED.contains(group.questionType())
                                                ? order(question, random)
                                                : List.of()))
                        .toList());
    }

    /** The options in their new order. Empty when they have to stay as they are. */
    private static List<Option> order(Question question, Random random) {
        var options = question.prompt().options();
        if (options == null
                || options.stream()
                        .anyMatch(o -> o.text() == null || REFERS.matcher(o.text()).find())
                || options.stream().map(Option::key).distinct().count() < options.size())
            return List.of();
        var mixed = new ArrayList<>(options);
        Collections.shuffle(mixed, random);
        return mixed;
    }

    private static Question rename(Question question, List<Option> mixed) {
        var old = question.prompt().options();
        Map<String, String> names = new HashMap<>();
        List<Option> options = new ArrayList<>();
        for (int i = 0; i < mixed.size(); i++) {
            String name = old.get(i).key();
            names.put(mixed.get(i).key(), name);
            options.add(new Option(name, mixed.get(i).text()));
        }
        var explanation = question.explanation();
        return new Question(
                question.number(),
                mixed.isEmpty() ? question.prompt() : new Prompt(question.prompt().text(), options),
                mixed.isEmpty()
                        ? question.answers()
                        : question.answers().stream()
                                .map(answer -> names.getOrDefault(answer, answer))
                                .sorted()
                                .toList(),
                explanation == null
                        ? null
                        : new Explanation(
                                rename(explanation.vi(), names), rename(explanation.en(), names)),
                question.media());
    }

    private static String rename(String text, Map<String, String> names) {
        if (text == null) return null;
        return NAMED.matcher(text)
                .replaceAll(found -> {
                    String key = found.group(1) == null ? found.group(2) : found.group(1);
                    return Matcher.quoteReplacement(names.getOrDefault(key, key));
                });
    }
}
