package com.bandup.modules.content.catalog.policy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.entity.AnswerKey;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.Option;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionGroup;
import com.bandup.modules.content.catalog.entity.QuestionPrompt;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.policy.ExamPolicy.Problem;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.function.Consumer;

class ExamPolicyTest {
    private static List<Problem> validate(ExamTest test) {
        return (test.getExamCode() == ExamCode.VSTEP
                        ? new VstepExamPolicy()
                        : new IeltsExamPolicy())
                .validate(test);
    }

    private static ExamTest vstep(Skill skill) {
        return TestFixtures.vstep(TestKind.SKILL, skill);
    }

    private static ExamTest ielts(Skill skill) {
        return TestFixtures.ielts(TestKind.SKILL, skill);
    }

    private static Problem problem(String path, String code) {
        return new Problem(path, code);
    }

    private static Question question(ExamTest test, int section, int group, int question) {
        return group(test, section, group).getQuestions().get(question);
    }

    private static QuestionGroup group(ExamTest test, int section, int group) {
        return test.getSections().get(section).getGroups().get(group);
    }

    private static ExamTest rearranged(ExamTest test, Consumer<List<TestSection>> change) {
        var sections = new ArrayList<>(test.getSections());
        change.accept(sections);
        test.replaceSections(sections);
        return test;
    }

    @Test
    void acceptsCompleteTests() {
        assertThat(validate(TestFixtures.vstep(TestKind.FULL, null))).isEmpty();
        assertThat(validate(TestFixtures.ielts(TestKind.FULL, null))).isEmpty();
        for (var skill : Skill.values())
            for (var kind : List.of(TestKind.SKILL, TestKind.PART)) {
                assertThat(validate(TestFixtures.vstep(kind, skill)))
                        .as("VSTEP " + skill)
                        .isEmpty();
                assertThat(validate(TestFixtures.ielts(kind, skill)))
                        .as("IELTS " + skill)
                        .isEmpty();
            }
    }

    @Test
    void rejectsWrongParts() {
        for (String code : new String[] {"LISTENING_PART_4", "LISTENING_PART_9", null}) {
            var foreign = vstep(Skill.LISTENING);
            foreign.getSections().get(2).setPartCode(code);
            assertThat(validate(foreign))
                    .contains(
                            problem("sections[2]", "PART_UNKNOWN"),
                            problem("LISTENING_PART_3", "PART_MISSING"));
        }
        assertThat(validate(rearranged(vstep(Skill.LISTENING), s -> s.remove(2))))
                .containsExactly(problem("LISTENING_PART_3", "PART_MISSING"));
        assertThat(validate(rearranged(vstep(Skill.READING), s -> Collections.swap(s, 0, 1))))
                .contains(problem("sections[1]", "PART_ORDER"));
        var twice = vstep(Skill.READING);
        twice.getSections().get(1).setPartCode("READING_PASSAGE_1");
        assertThat(validate(twice))
                .containsExactly(
                        problem("sections[1]", "PART_DUPLICATED"),
                        problem("READING_PASSAGE_2", "PART_MISSING"));
        var writing = vstep(Skill.WRITING).getSections().getFirst();
        assertThat(validate(rearranged(vstep(Skill.READING), s -> s.add(writing))))
                .containsExactly(problem("sections[4]", "PART_EXTRA"));
        var twoParts = vstep(Skill.READING);
        twoParts.setKind(TestKind.PART);
        assertThat(validate(rearranged(twoParts, s -> s.subList(2, 4).clear())))
                .containsExactly(problem("sections[1]", "PART_EXTRA"));
        for (var kind : TestKind.values()) {
            var empty = TestFixtures.vstep(kind, Skill.READING);
            empty.replaceSections(List.of());
            assertThat(validate(empty)).extracting(Problem::code).contains("PART_MISSING");
        }
    }

    @Test
    void needsADuration() {
        var test = vstep(Skill.READING);
        test.setDurationSeconds(null);
        assertThat(validate(test)).containsExactly(problem("", "DURATION_MISSING"));
    }

    @Test
    void countsVstepListeningByPart() {
        for (int part = 0; part < 3; part++) {
            var test = vstep(Skill.LISTENING);
            test.getSections().get(part).getGroups().getLast().getQuestions().removeLast();
            assertThat(validate(test))
                    .contains(problem("sections[" + part + "]", "QUESTION_COUNT"));
        }
        var typed = vstep(Skill.LISTENING);
        group(typed, 0, 0).setQuestionType(QuestionType.COMPLETION);
        assertThat(validate(typed)).contains(problem("sections[0].groups[0]", "QUESTION_TYPE"));
        var threeOptions = vstep(Skill.LISTENING);
        question(threeOptions, 1, 2, 3)
                .setPrompt(new QuestionPrompt("Where?", TestFixtures.options(3)));
        assertThat(validate(threeOptions))
                .containsExactly(problem("sections[1].groups[2].questions[3]", "OPTIONS"));
    }

    @Test
    void checksVstepSpeaking() {
        var oneTopic = vstep(Skill.SPEAKING);
        oneTopic.getSections().getFirst().getGroups().removeLast();
        assertThat(validate(oneTopic)).contains(problem("sections[0]", "GROUP_COUNT"));
        var twoSolutions = vstep(Skill.SPEAKING);
        question(twoSolutions, 1, 0, 0)
                .setPrompt(new QuestionPrompt("Choose", TestFixtures.options(2)));
        assertThat(validate(twoSolutions))
                .containsExactly(problem("sections[1].groups[0].questions[0]", "OPTIONS"));
    }

    @Test
    void countsIeltsReadingInTotal() {
        var moved = ielts(Skill.READING); // 14/13/13 becomes 13/13/14
        group(moved, 0, 1).getQuestions().removeLast();
        int number = 14;
        for (int section = 1; section < 3; section++)
            for (var question : group(moved, section, 0).getQuestions())
                question.setNumber(number++);
        group(moved, 2, 0)
                .addQuestion(TestFixtures.question(QuestionType.YES_NO_NOT_GIVEN, number));
        assertThat(validate(moved)).isEmpty();
        group(moved, 2, 0).getQuestions().removeLast();
        assertThat(validate(moved)).containsExactly(problem("", "QUESTION_COUNT"));
    }

    @Test
    void partPracticeHasNoFixedCount() {
        var test = rearranged(vstep(Skill.LISTENING), s -> s.retainAll(List.of(s.get(1))));
        test.setKind(TestKind.PART);
        test.getSections().getFirst().getGroups().subList(1, 3).clear();
        assertThat(group(test, 0, 0).getQuestions())
                .extracting(Question::getNumber)
                .containsExactly(9, 10, 11, 12);
        assertThat(validate(test)).isEmpty();
        group(test, 0, 0).getQuestions().clear();
        assertThat(validate(test))
                .containsExactlyInAnyOrder(
                        problem("sections[0]", "QUESTION_COUNT"),
                        problem("sections[0].groups[0]", "QUESTION_COUNT"));
    }

    @Test
    void multiResponseTakesSeveralNumbers() {
        var test = ielts(Skill.LISTENING);
        assertThat(question(test, 2, 0, 0).getNumber()).isEqualTo(21);
        assertThat(question(test, 2, 1, 0).getNumber()).isEqualTo(23);
        assertThat(validate(test)).isEmpty();
        question(test, 2, 1, 0).setNumber(22);
        assertThat(validate(test))
                .contains(problem("sections[2].groups[1].questions[0]", "NUMBERING"));
    }

    @Test
    void numbersStartAtOneInEverySkill() {
        var test = TestFixtures.vstep(TestKind.FULL, null);
        assertThat(question(test, 3, 0, 0).getNumber()).isEqualTo(1);
        question(test, 0, 0, 0).setNumber(2);
        assertThat(validate(test))
                .contains(problem("sections[0].groups[0].questions[0]", "NUMBERING"));
    }

    @Test
    void checksAnswers() {
        for (List<String> answers :
                Arrays.asList(
                        null, List.<String>of(), List.of("A", "B"), List.of("E"), List.of(" ")))
            assertThat(answered(vstep(Skill.READING), 0, answers))
                    .as("MCQ_SINGLE " + answers)
                    .containsExactly(problem("sections[0].groups[0].questions[0]", "ANSWER"));
        assertThat(answered(ielts(Skill.READING), 0, List.of("MAYBE")))
                .containsExactly(problem("sections[0].groups[0].questions[0]", "ANSWER"));
        assertThat(answered(ielts(Skill.LISTENING), 0, List.of("ok", "\t")))
                .containsExactly(problem("sections[0].groups[0].questions[0]", "ANSWER"));
        assertThat(answered(ielts(Skill.LISTENING), 2, List.of("A", "A")))
                .containsExactly(problem("sections[2].groups[0].questions[0]", "ANSWER"));
        assertThat(answered(vstep(Skill.WRITING), 0, List.of("Dear")))
                .containsExactly(problem("sections[0].groups[0].questions[0]", "ANSWER"));

        var repeated = vstep(Skill.READING);
        var options = new ArrayList<>(TestFixtures.options(4));
        options.set(3, options.get(0));
        question(repeated, 0, 0, 0).setPrompt(new QuestionPrompt("Which?", options));
        assertThat(validate(repeated))
                .containsExactly(problem("sections[0].groups[0].questions[0]", "OPTIONS"));
    }

    private static List<Problem> answered(ExamTest test, int section, List<String> answers) {
        question(test, section, 0, 0).setAnswerKey(answers == null ? null : new AnswerKey(answers));
        return validate(test);
    }

    @Test
    void reportsEmptyQuestions() {
        var at = "sections[0].groups[0].questions[0]";
        var blank = vstep(Skill.READING);
        group(blank, 0, 0).setContent(null);
        question(blank, 0, 0, 0).setPrompt(new QuestionPrompt(" ", TestFixtures.options(4)));
        assertThat(validate(blank)).containsExactly(problem(at, "PROMPT_MISSING"));
        question(blank, 0, 0, 0).addMedia(TestFixtures.image());
        assertThat(validate(blank)).isEmpty();
        question(blank, 0, 0, 0).setPrompt(null);
        assertThat(validate(blank)).extracting(Problem::code).doesNotContain("PROMPT_MISSING");

        var gaps = ielts(Skill.LISTENING);
        question(gaps, 0, 0, 0).setPrompt(new QuestionPrompt(null, null));
        assertThat(validate(gaps)).as("the group has the text").isEmpty();
        group(gaps, 1, 0).setContent(null);
        question(gaps, 1, 0, 0).setPrompt(new QuestionPrompt(null, null));
        assertThat(validate(gaps)).as("the group has the diagram").isEmpty();
    }

    @Test
    void reportsEmptyOptions() {
        for (var type :
                List.of(
                        QuestionType.MCQ_SINGLE,
                        QuestionType.MULTI_RESPONSE,
                        QuestionType.SPEAKING_SOLUTION)) {
            var test = blankOption(type);
            var missing = problem("sections[0].groups[0].questions[0]", "OPTION_TEXT_MISSING");
            assertThat(validate(test)).as(type.name()).contains(missing);
            group(test, 0, 0).addMedia(TestFixtures.image());
            assertThat(validate(test)).as(type + " with an image").doesNotContain(missing);
        }
        // The keys name paragraphs of the passage, so they need no text.
        assertThat(validate(blankOption(QuestionType.MATCHING_INFORMATION)))
                .extracting(Problem::code)
                .doesNotContain("OPTION_TEXT_MISSING");
    }

    private static ExamTest blankOption(QuestionType type) {
        var test = TestFixtures.ielts(TestKind.PART, Skill.READING);
        test.getSections().getFirst().getGroups().clear();
        var group = TestFixtures.group(type, 1, 1);
        test.getSections().getFirst().addGroup(group);
        var options = new ArrayList<>(TestFixtures.options(5));
        options.set(1, new Option("B", " "));
        group.getQuestions().getFirst().setPrompt(new QuestionPrompt("Which?", options));
        return test;
    }

    @Test
    void requiresMedia() {
        var test = vstep(Skill.LISTENING);
        var section = test.getSections().get(1);
        section.getMedia().clear();
        section.getGroups().forEach(group -> group.addMedia(TestFixtures.audio()));
        assertThat(validate(test)).isEmpty();
        section.getGroups().get(1).getMedia().clear();
        assertThat(validate(test)).containsExactly(problem("sections[1]", "AUDIO_MISSING"));

        var diagram = ielts(Skill.LISTENING);
        group(diagram, 1, 0).getMedia().clear();
        assertThat(validate(diagram))
                .containsExactly(problem("sections[1].groups[0]", "IMAGE_MISSING"));

        var reading = vstep(Skill.READING);
        reading.getSections().get(2).setContent(null);
        assertThat(validate(reading)).containsExactly(problem("sections[2]", "PASSAGE_MISSING"));
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "MCQ_SINGLE",
                "MULTI_RESPONSE",
                "TRUE_FALSE_NOT_GIVEN",
                "YES_NO_NOT_GIVEN",
                "MATCHING_HEADINGS",
                "MATCHING_INFORMATION",
                "MATCHING_FEATURES",
                "MATCHING_SENTENCE_ENDINGS",
                "SENTENCE_COMPLETION",
                "COMPLETION",
                "SHORT_ANSWER",
                "DIAGRAM_LABELING",
                "WRITING_TASK1_ACADEMIC",
                "WRITING_TASK1_GENERAL",
                "WRITING_TASK2",
                "SPEAKING_PART1",
                "SPEAKING_PART2",
                "SPEAKING_PART3"
            })
    void keepsEveryLegacyQuestionType(String name) {
        var type = QuestionType.valueOf(name);
        var accepted = new ArrayList<String>();
        for (var section : TestFixtures.ielts(TestKind.FULL, null).getSections()) {
            var test = TestFixtures.ielts(TestKind.PART, section.getSkill());
            var only = test.getSections().getFirst();
            only.setPartCode(section.getPartCode());
            only.getGroups().clear();
            only.addGroup(TestFixtures.group(type, 1, 1));
            if (validate(test).isEmpty()) accepted.add(section.getPartCode());
        }
        assertThat(accepted).isNotEmpty();
    }

    @ParameterizedTest
    @EnumSource(TestKind.class)
    void neverFailsOnAnIncompleteDraft(TestKind kind) {
        for (var test :
                List.of(
                        TestFixtures.vstep(kind, Skill.LISTENING),
                        TestFixtures.ielts(kind, Skill.READING))) {
            for (var section : test.getSections()) {
                section.setContent(null);
                section.getMedia().clear();
                for (var group : section.getGroups()) {
                    group.setContent(null);
                    for (var question : group.getQuestions()) {
                        question.setPrompt(new QuestionPrompt(null, null));
                        question.setAnswerKey(new AnswerKey(null));
                    }
                }
            }
            assertThatCode(() -> assertThat(validate(test)).isNotEmpty())
                    .doesNotThrowAnyException();
        }
    }
}
