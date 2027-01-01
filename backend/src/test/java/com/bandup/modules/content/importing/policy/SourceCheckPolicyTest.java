package com.bandup.modules.content.importing.policy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.GroupContent;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Option;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Prompt;
import com.bandup.modules.content.catalog.dto.request.SaveTestRequest.Question;
import com.bandup.modules.content.catalog.dto.response.ExamPartResponse;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.importing.entity.ImportMark;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;
import java.util.Set;

class SourceCheckPolicyTest {
    private static final String SOURCE =
            """
            READING PASSAGE 1
            The Sand of Rivers
            A  Rivers move about 3.5 million tonnes of sand, and it takes a long ti-
            me. “They don’t stop,” said Dr. Lee.
            Questions 1-3
            Complete the notes. Write ONE WORD ONLY.
            1  Rivers carry ................. to the sea.
            2  Dr Lee says that rivers   never stop.
            Look at the map below.\
            """;

    private static Question question(int number, String text, String... answers) {
        return new Question(
                number, new Prompt(text, List.<Option>of()), List.of(answers), null, null);
    }

    private static SaveTestRequest.Section section(
            QuestionType type, String passage, String shared, Question... questions) {
        return new SaveTestRequest.Section(
                "READING_PASSAGE_1",
                "The Sand of Rivers",
                null,
                null,
                new SaveTestRequest.SectionContent(passage, null),
                null,
                List.of(
                        new SaveTestRequest.Group(
                                type,
                                "Complete the notes. Write **ONE WORD ONLY**.",
                                new GroupContent(shared, List.of(), null),
                                null,
                                List.of(questions))),
                null);
    }

    private static List<ImportMark> check(SaveTestRequest.Section section, String answers) {
        return SourceCheckPolicy.check(section, SOURCE, answers, null);
    }

    @Test
    void aCopyWithAnotherLayoutHasNoMarks() {
        var section =
                section(
                        QuestionType.SENTENCE_COMPLETION,
                        "**A** Rivers move about 3.5 million tonnes of sand, and it takes a long time. \"They don't stop,\" said Dr. Lee.",
                        null,
                        question(1, "Rivers carry ______ to the sea.", "sand"),
                        question(2, "Dr Lee says that rivers never stop.", "TRUE"));
        assertThat(check(section, "1 sand\n2 TRUE")).isEmpty();
    }

    @Test
    void whatIsNotInTheSourceIsMarkedWhereItStands() {
        var section =
                section(
                        QuestionType.SENTENCE_COMPLETION,
                        "Rivers move about 35 million tonnes of sand. They never stop.",
                        "[Image: a map of a river] [unreadable]",
                        question(1, "Rivers carry ______ to the lake.", "sand"));
        assertThat(check(section, "1 sand"))
                .extracting(
                        mark -> mark.code().name(),
                        ImportMark::group,
                        ImportMark::question,
                        ImportMark::text)
                .containsExactly(
                        tuple(
                                "NOT_IN_SOURCE",
                                null,
                                null,
                                "Rivers move about 35 million tonnes of sand"),
                        tuple("IMAGE", 0, null, "[Image: a map of a river]"),
                        tuple("UNREADABLE", 0, null, null),
                        tuple("NOT_IN_SOURCE", 0, 1, "to the lake"));
    }

    /** Every way of printing an answer key seen so far, and the ones that must not pass. */
    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            value = {
                "SHORT_ANSWER | sand | 1. sand 2. water | true",
                "SHORT_ANSWER | water | 1. sand 2. water | false",
                "SHORT_ANSWER | the river | 1 (the) river | true",
                "SHORT_ANSWER | 7.30 | 1 7.30 am 2 8.00 | true",
                "SHORT_ANSWER | 2 years | 1 2 years 2 sand | true",
                "SHORT_ANSWER | sand | 11 sand 12 water | false",
                "MCQ_SINGLE | A | 1-A; 2-B | true",
                "MCQ_SINGLE | B | 1-A; 2-B | false",
                "MCQ_SINGLE | A | 1 | false",
                "TRUE_FALSE_NOT_GIVEN | NOT_GIVEN | 1. Not Given | true",
                "TRUE_FALSE_NOT_GIVEN | NOT_GIVEN | 1 NG 2 T | true",
                "TRUE_FALSE_NOT_GIVEN | TRUE | 1 NG 2 T | false",
                "MATCHING_HEADINGS | iv | 1 iv | true",
                "MATCHING_HEADINGS | iv | 1 i | false",
            })
    void anAnswerStandsNextToItsNumber(
            QuestionType type, String answer, String key, boolean confirmed) {
        var marks = check(section(type, null, null, question(1, null, answer)), key);
        assertThat(marks).hasSize(confirmed ? 0 : 1);
        if (!confirmed) {
            assertThat(marks.getFirst().code().name()).isEqualTo("ANSWER_UNCONFIRMED");
            assertThat(marks.getFirst().question()).isEqualTo(1);
        }
    }

    @Test
    void severalAnswersShareSeveralNumbers() {
        var section = section(QuestionType.MULTI_RESPONSE, null, null, question(1, null, "B", "D"));
        assertThat(check(section, "1 & 2 B, D 3 A")).isEmpty();
        assertThat(check(section, "1 & 2 B, C 3 D")).hasSize(1);
    }

    @Test
    void missingAnswersAreReportedOnce() {
        var closed =
                section(
                        QuestionType.SHORT_ANSWER,
                        null,
                        null,
                        question(1, null),
                        question(2, null));
        assertThat(check(closed, " "))
                .extracting(mark -> mark.code().name())
                .containsExactly("NO_ANSWERS");
        assertThat(check(section(QuestionType.WRITING_ESSAY, null, null, question(1, null)), ""))
                .isEmpty();
    }

    @Test
    void aPartAloneHasItsQuestionsCounted() {
        var rules =
                new ExamPartResponse(
                        "READING_PASSAGE_1", 3, 3, Set.of(QuestionType.MULTI_RESPONSE));
        var two = section(QuestionType.MULTI_RESPONSE, null, null, question(1, null, "B", "D"));
        assertThat(SourceCheckPolicy.check(two, SOURCE, "1 2 B D", rules))
                .extracting(ImportMark::text)
                .containsExactly("2");
        var three =
                section(QuestionType.MULTI_RESPONSE, null, null, question(1, null, "B", "D", "E"));
        assertThat(SourceCheckPolicy.check(three, SOURCE, "1 2 3 B D E", rules)).isEmpty();
    }
}
