package com.bandup.modules.content.importing.policy;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.response.ExamPartResponse;
import com.bandup.modules.content.catalog.enumType.QuestionType.Shape;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.importing.enumType.ImportMarkCode;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Compares what AI copied with the lines it copied from, and changes nothing. Only letters and
 * numbers count: line breaks, hyphens, quotes and Markdown differ in a good copy too. What AI left
 * out is not found here, only what it wrote itself.
 */
@RequiredArgsConstructor(access = AccessLevel.PRIVATE)
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SourceCheckPolicy {
    private static final Pattern IMAGE = Pattern.compile("(?i)\\[(?:image|picture)\\b[^\\]]*]");
    private static final Pattern UNREADABLE = Pattern.compile("(?i)\\[unreadable]");

    /** Ends of sentences, lines, table cells and gaps. A point inside a number is not one. */
    private static final Pattern BREAK =
            Pattern.compile("[.!?…]+(?!\\d)|[\\n|;:]|_{2,}|\\.{3,}|\\[[^\\]]*]|<br ?/?>");

    /** All but letters, numbers, and the marks between two digits. */
    private static final Pattern NOISE =
            Pattern.compile("[^\\p{L}\\p{N}.,:/]|(?<!\\d)[.,:/]|[.,:/](?!\\d)");

    private static final Pattern NO_WORD = Pattern.compile("[^\\p{L}\\p{N}]+");
    private static final int MAX_QUOTE = 200;

    /** An answer further from its number belongs to something else. */
    private static final int ANSWER_DISTANCE = 120;

    private static final Map<String, List<String>> ANSWER_SPELLINGS =
            Map.of(
                    "TRUE", List.of("true", "t"),
                    "FALSE", List.of("false", "f"),
                    "YES", List.of("yes", "y"),
                    "NO", List.of("no", "n"),
                    "NOT_GIVEN", List.of("not given", "ng", "notgiven"));

    String partCode;
    String source;
    String answers;
    List<ImportMark> marks = new ArrayList<>();

    /**
     * @param text the lines this part was copied from
     * @param answers the lines with its answers, blank when there are none
     * @param alone the rules of this part when it is a test of its own, else null: a longer test
     *     has its questions counted before it is published
     */
    public static List<ImportMark> check(
            SaveTestRequest.Section section, String text, String answers, ExamPartResponse alone) {
        var check = new SourceCheckPolicy(section.partCode(), letters(text), answers);
        check.section(section, alone);
        return List.copyOf(check.marks);
    }

    private void section(SaveTestRequest.Section section, ExamPartResponse alone) {
        var content = section.content();
        words(
                null,
                null,
                Stream.of(
                        section.title(),
                        section.instructions(),
                        content == null ? null : content.passage(),
                        content == null ? null : content.transcript()));
        boolean closed = false;
        int count = 0;
        for (int g = 0; g < section.groups().size(); g++) {
            var group = section.groups().get(g);
            var shared = group.content();
            words(
                    g,
                    null,
                    Stream.concat(
                            Stream.of(
                                    group.instructions(),
                                    shared == null ? null : shared.text(),
                                    shared == null ? null : shared.transcript()),
                            options(shared == null ? null : shared.options())));
            for (var question : group.questions()) {
                words(
                        g,
                        question.number(),
                        Stream.concat(
                                Stream.of(question.prompt().text()),
                                options(question.prompt().options())));
                boolean many = group.questionType().getShape() == Shape.MANY;
                int slots = many ? Math.max(1, question.answers().size()) : 1;
                count += slots;
                if (group.questionType().getShape() == Shape.OPEN) continue;
                closed = true;
                if (!answers.isBlank()) answer(g, question, slots);
            }
        }
        if (closed && answers.isBlank()) mark(ImportMarkCode.NO_ANSWERS, null, null, null);
        if (alone != null && (count < alone.minQuestions() || count > alone.maxQuestions()))
            mark(ImportMarkCode.QUESTION_COUNT, null, null, String.valueOf(count));
    }

    private static Stream<String> options(List<SaveTestRequest.Option> options) {
        return options == null ? Stream.of() : options.stream().map(SaveTestRequest.Option::text);
    }

    /** At most one mark of a kind for each place: the person reads the whole place anyway. */
    private void words(Integer group, Integer question, Stream<String> texts) {
        Set<ImportMarkCode> seen = EnumSet.noneOf(ImportMarkCode.class);
        texts.filter(text -> text != null)
                .forEach(text -> {
                    var image = IMAGE.matcher(text);
                    if (image.find() && seen.add(ImportMarkCode.IMAGE))
                        mark(ImportMarkCode.IMAGE, group, question, image.group());
                    if (UNREADABLE.matcher(text).find() && seen.add(ImportMarkCode.UNREADABLE))
                        mark(ImportMarkCode.UNREADABLE, group, question, null);
                    BREAK.splitAsStream(text)
                            .filter(piece -> !source.contains(letters(piece)))
                            .findFirst()
                            .filter(piece -> seen.add(ImportMarkCode.NOT_IN_SOURCE))
                            .ifPresent(piece ->
                                    mark(
                                            ImportMarkCode.NOT_IN_SOURCE,
                                            group,
                                            question,
                                            piece.strip()));
                });
    }

    private void answer(int group, SaveTestRequest.Question question, int slots) {
        for (String answer : question.answers()) {
            if (stands(answer, question.number(), slots)) continue;
            mark(ImportMarkCode.ANSWER_UNCONFIRMED, group, question.number(), answer);
            return;
        }
    }

    /** Is the answer between the number of its question and the number after it? */
    private boolean stands(String answer, int number, int slots) {
        var spellings = ANSWER_SPELLINGS.getOrDefault(answer, List.of(answer));
        var start = Pattern.compile("(?<![\\d.,:])" + number + "(?!\\d|[.,:]\\d)").matcher(answers);
        var next = Pattern.compile("(?<![\\d.,:])" + (number + slots) + "(?!\\d|[.,:]\\d)");
        while (start.find()) {
            int longest = spellings.stream().mapToInt(String::length).max().orElse(0);
            int end = Math.min(answers.length(), start.end() + longest + ANSWER_DISTANCE);
            String after = answers.substring(start.end(), end);
            var stop = next.matcher(after);
            // The answer itself may hold that number, as in "8 9 years".
            String near = stop.find() ? after.substring(0, stop.start()) : after;
            for (String spelling : spellings)
                if (words(near).contains(words(spelling))
                        || words(after).startsWith(words(spelling))) return true;
        }
        return false;
    }

    private void mark(ImportMarkCode code, Integer group, Integer question, String text) {
        String quote =
                text == null || text.length() <= MAX_QUOTE ? text : text.substring(0, MAX_QUOTE);
        marks.add(new ImportMark(code, partCode, group, question, quote));
    }

    /** Lower-case words with one space around each. */
    private static String words(String text) {
        return " " + NO_WORD.matcher(plain(text)).replaceAll(" ").strip() + " ";
    }

    private static String letters(String text) {
        return NOISE.matcher(plain(text)).replaceAll("");
    }

    private static String plain(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT);
    }
}
