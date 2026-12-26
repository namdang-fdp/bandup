package com.bandup.modules.content.catalog.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.TestFixtures;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.GroupContent;
import com.bandup.modules.content.catalog.entity.Option;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionPrompt;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import org.junit.jupiter.api.Test;

import java.util.List;

class QuestionPrintPolicyTest {
    private static final String STEM = "What does the writer say about the old bridge?";

    private static Question first(ExamTest test) {
        return test.getSections().getFirst().getGroups().getFirst().getQuestions().getFirst();
    }

    /** A test whose first question is this one and whose others are too short to count. */
    private static ExamTest test(String stem, String... options) {
        var test = TestFixtures.vstep(TestKind.PART, Skill.READING);
        var group = test.getSections().getFirst().getGroups().getFirst();
        group.setContent(null);
        group.getQuestions().forEach(q -> q.setPrompt(new QuestionPrompt("Q", null)));
        first(test)
                .setPrompt(
                        new QuestionPrompt(
                                stem,
                                List.of(options).stream().map(o -> new Option("A", o)).toList()));
        return test;
    }

    @Test
    void sameStemWithOtherOptionsIsNotADuplicate() {
        var one = QuestionPrintPolicy.prints(test(STEM, "It is closed", "It is new"));
        assertThat(one).hasSize(1);
        assertThat(QuestionPrintPolicy.prints(test(STEM, "It is closed", "It is long")))
                .doesNotContainAnyElementsOf(one);
    }

    @Test
    void ignoresCaseSpacesAndPunctuation() {
        var one = QuestionPrintPolicy.prints(test(STEM, "It is closed", "It is new"));
        assertThat(
                        QuestionPrintPolicy.prints(
                                test(
                                        " what does the WRITER say,  about the old\nbridge",
                                        "it is new.",
                                        "\uFF29t is closed")))
                .as("also with the options in another order")
                .isEqualTo(one);
    }

    @Test
    void readsARequestLikeAStoredTest() {
        for (var test :
                List.of(
                        TestFixtures.vstep(TestKind.FULL, null),
                        TestFixtures.ielts(TestKind.FULL, null)))
            assertThat(QuestionPrintPolicy.prints(TestFixtures.toRequest(test)))
                    .isNotEmpty()
                    .isEqualTo(QuestionPrintPolicy.prints(test));
    }

    @Test
    void aQuestionWithoutWordsCountsWithTheTextOfItsGroup() {
        var test = test(null);
        assertThat(QuestionPrintPolicy.prints(test)).isEmpty();
        var group = test.getSections().getFirst().getGroups().getFirst();
        group.setContent(new GroupContent("The ferry leaves at (1) ___ every day.", null, null));
        assertThat(QuestionPrintPolicy.prints(test)).hasSize(1);
    }

    @Test
    void leavesOutQuestionsThatSayTooLittle() {
        assertThat(QuestionPrintPolicy.prints(test("Choose one.", "A"))).isEmpty();
    }
}
