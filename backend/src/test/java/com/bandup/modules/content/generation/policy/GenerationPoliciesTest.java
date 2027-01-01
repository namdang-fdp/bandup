package com.bandup.modules.content.generation.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Explanation;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Group;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Option;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Prompt;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Question;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Section;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.SectionContent;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.generation.entity.GeneratedPart;
import com.bandup.modules.content.generation.policy.SolutionPolicy.Solution;
import com.bandup.modules.content.importing.entity.ImportMark;
import com.bandup.modules.content.importing.enumType.ImportMarkCode;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

class GenerationPoliciesTest {
    private static final List<Option> OPTIONS =
            List.of(
                    new Option("A", "one"),
                    new Option("B", "two"),
                    new Option("C", "three"),
                    new Option("D", "four"));

    private static Section section(
            QuestionType type, List<Option> options, List<String> answers, String explanation) {
        var question =
                new Question(
                        1,
                        new Prompt("Which?", options),
                        answers,
                        new Explanation(explanation, explanation),
                        List.of());
        return new Section(
                "READING_PASSAGE_1",
                null,
                null,
                null,
                new SectionContent("Rivers move sand.", null),
                List.of(),
                List.of(new Group(type, null, null, List.of(), List.of(question))),
                null);
    }

    private static Question shuffled(Section section, UUID id) {
        return ShufflePolicy.shuffle(section, id).groups().getFirst().questions().getFirst();
    }

    private static String text(Question question, String key) {
        return question.prompt().options().stream()
                .filter(option -> option.key().equals(key))
                .findFirst()
                .orElseThrow()
                .text();
    }

    @Test
    void answersAndExplanationsFollowTheirOptions() {
        var section =
                section(
                        QuestionType.MULTI_RESPONSE,
                        OPTIONS,
                        List.of("A", "C"),
                        "[[A]]|[[ C ]]|đáp án B|A reader|Option D|options are|[[iv]]");
        Set<String> orders = new HashSet<>();
        for (int i = 0; i < 50; i++) {
            var id = UUID.randomUUID();
            var question = shuffled(section, id);
            assertThat(question).isEqualTo(shuffled(section, id));
            assertThat(question.prompt().options().stream().map(Option::key))
                    .containsExactly("A", "B", "C", "D");
            assertThat(question.answers()).isSorted();
            assertThat(question.answers().stream().map(key -> text(question, key)))
                    .containsExactlyInAnyOrder("one", "three");
            var words = question.explanation().vi().split("\\|");
            assertThat(text(question, words[0])).isEqualTo("one");
            assertThat(text(question, words[1])).isEqualTo("three");
            assertThat(text(question, words[2].substring("đáp án ".length()))).isEqualTo("two");
            assertThat(words[3]).isEqualTo("A reader");
            assertThat(text(question, words[4].substring("Option ".length()))).isEqualTo("four");
            assertThat(words[5]).isEqualTo("options are");
            assertThat(words[6]).isEqualTo("iv");
            orders.add(
                    question.prompt().options().stream()
                            .map(Option::text)
                            .collect(Collectors.joining()));
        }
        assertThat(orders).hasSizeGreaterThan(10);
    }

    @Test
    void theRightAnswersOfOneTestSpreadOverTheLetters() {
        var one = section(QuestionType.MCQ_SINGLE, OPTIONS, List.of("A"), "").groups().getFirst();
        var section =
                new Section(
                        "READING_PASSAGE_1",
                        null,
                        null,
                        null,
                        null,
                        List.of(),
                        List.of(
                                new Group(
                                        one.questionType(),
                                        null,
                                        null,
                                        List.of(),
                                        Collections.nCopies(10, one.questions().getFirst()))),
                        null);
        int letters = 0;
        for (int i = 0; i < 1000; i++)
            letters +=
                    (int)
                            ShufflePolicy.shuffle(section, UUID.randomUUID())
                                    .groups()
                                    .getFirst()
                                    .questions()
                                    .stream()
                                    .map(question -> question.answers().getFirst())
                                    .distinct()
                                    .count();
        // Ten fair draws of four letters show 3.77 of them.
        assertThat(letters / 1000.0).isBetween(3.6, 3.95);
    }

    @Test
    void optionsWhoseOrderMattersStay() {
        var above = List.of(new Option("A", "one"), new Option("B", "None of the above"));
        var both = List.of(new Option("A", "one"), new Option("B", "Both A and C"));
        for (var section :
                List.of(
                        section(QuestionType.MCQ_SINGLE, above, List.of("A"), "[[A]]"),
                        section(QuestionType.MCQ_SINGLE, both, List.of("A"), "[[A]]"),
                        section(QuestionType.MATCHING_FEATURES, OPTIONS, List.of("A"), "[[A]]")))
            for (int i = 0; i < 20; i++) {
                var question = shuffled(section, UUID.randomUUID());
                assertThat(question.prompt())
                        .isEqualTo(section.groups().getFirst().questions().getFirst().prompt());
                assertThat(question.answers()).containsExactly("A");
                assertThat(question.explanation().vi()).isEqualTo("A");
            }
    }

    @Test
    void onlyLongRunsOfWordsAreCopies() {
        var part =
                new GeneratedPart(
                        section(QuestionType.MCQ_SINGLE, OPTIONS, List.of("A"), ""),
                        List.of(
                                List.of(
                                        new GeneratedPart.Turn("MAN_1", "a b c d e f"),
                                        new GeneratedPart.Turn("WOMAN_1", "g h i j k l"))));
        assertThat(SamplePolicy.copied(part, List.of())).isFalse();
        assertThat(SamplePolicy.copied(part, List.of("Rivers move sand. one two three four")))
                .isFalse();
        assertThat(SamplePolicy.copied(part, List.of("A, b. C d e f g h i j k"))).isFalse();
        // Also across the turns of a conversation, whatever stands between the words.
        assertThat(SamplePolicy.copied(part, List.of("x A, b. C d\ne f g h i j k L!"))).isTrue();
    }

    @Test
    void gapsAcceptAnySpelling() {
        var section =
                section(
                        QuestionType.SENTENCE_COMPLETION,
                        List.of(),
                        List.of("9 years", "nine years"),
                        "");
        assertThat(marks(section, new Solution(1, List.of(" Nine  Years"), List.of(), "q")))
                .isEmpty();
        assertThat(marks(section, new Solution(1, List.of("ten years"), List.of("x"), "q")))
                .containsExactly(ImportMarkCode.SOLVED_DIFFERENTLY);
    }

    @Test
    void nothingProvesWhatIsNotGiven() {
        var section =
                section(QuestionType.TRUE_FALSE_NOT_GIVEN, List.of(), List.of("NOT_GIVEN"), "");
        assertThat(marks(section, new Solution(1, List.of("NOT_GIVEN"), List.of(), null)))
                .isEmpty();
        assertThat(marks(section, new Solution(1, List.of("TRUE"), List.of(), null)))
                .containsExactly(ImportMarkCode.SOLVED_DIFFERENTLY);
    }

    private static List<ImportMarkCode> marks(Section section, Solution solution) {
        return SolutionPolicy.check(section, List.of(solution)).stream()
                .map(ImportMark::code)
                .toList();
    }

    private static Group group(QuestionType type, int number, List<String> answers) {
        var question = new Question(number, new Prompt("Which?", OPTIONS), answers, null, null);
        return new Group(type, null, null, null, List.of(question));
    }

    private static GeneratedPart heard(List<Group> groups, String... scripts) {
        return new GeneratedPart(
                new Section("LISTENING_PART_1", null, null, null, null, null, groups, null),
                Arrays.stream(scripts)
                        .map(text ->
                                text.isEmpty()
                                        ? List.<GeneratedPart.Turn>of()
                                        : List.of(
                                                new GeneratedPart.Turn("MAN_1", text),
                                                new GeneratedPart.Turn("WOMAN_1", "Oh -- yes.")))
                        .toList());
    }

    @Test
    void voicesReadShortPiecesAndTheTranscriptHasTheirWords() {
        var groups =
                List.of(
                        group(QuestionType.MCQ_SINGLE, 1, List.of("A")),
                        group(QuestionType.MULTI_RESPONSE, 2, List.of("A", "B")),
                        group(QuestionType.MCQ_SINGLE, 4, List.of("A")));
        String sentence = "One two three four five six seven eight nine ten. ";
        String text = " Hello,\n " + sentence.repeat(9) + "word ".repeat(60) + "x".repeat(450);
        var pieces = ScriptPolicy.pieces(heard(groups, text, "", "Good\u00a0bye. \n\t"));
        assertThat(pieces).allMatch(piece -> piece.text().length() <= 200);
        assertThat(pieces.get(0))
                .isEqualTo(new ScriptPolicy.Piece("NARRATOR", "Questions 1 to 3.", 1000));
        assertThat(pieces.get(1).text()).startsWith("Hello, One").endsWith("ten.");
        assertThat(pieces.reversed().get(2).text()).isEqualTo("Question 4.");
        assertThat(pieces.reversed().get(1).text()).isEqualTo("Good bye.");
        assertThat(pieces.getLast())
                .isEqualTo(new ScriptPolicy.Piece("WOMAN_1", "Oh -- yes.", 3000));

        String transcript = ScriptPolicy.transcript(pieces);
        assertThat(transcript.lines()).hasSize(6);
        // Nothing is lost, except the space that a cut inside a very long word adds.
        assertThat(transcript.lines().skip(1).findFirst().orElseThrow().replace(" ", ""))
                .isEqualTo(text.replaceAll("\\s", ""));
        assertThat(transcript.replace("\n", " "))
                .isEqualTo(
                        pieces.stream()
                                .map(ScriptPolicy.Piece::text)
                                .collect(Collectors.joining(" ")));
    }

    @Test
    void refusesScriptsThatCannotBeRead() {
        var groups =
                List.of(
                        group(QuestionType.MCQ_SINGLE, 1, List.of("A")),
                        group(QuestionType.MCQ_SINGLE, 2, List.of("A")));
        assertThat(ScriptPolicy.problems(heard(groups, "", ""), true)).isEmpty();
        assertThat(ScriptPolicy.problems(heard(groups, "One.", ""), false)).isEmpty();
        for (var part :
                List.of(
                        heard(groups, "One.", ""),
                        heard(groups, "", "One."),
                        heard(groups, "One.")))
            assertThat(ScriptPolicy.problems(part, true)).containsExactly("SCRIPT_MISSING");
        for (String text : List.of("word ".repeat(2500), "- ".repeat(9) + "One. ".repeat(2400)))
            assertThat(ScriptPolicy.problems(heard(groups, text, "One."), true))
                    .containsExactly("SCRIPT_TOO_LONG");
    }
}
