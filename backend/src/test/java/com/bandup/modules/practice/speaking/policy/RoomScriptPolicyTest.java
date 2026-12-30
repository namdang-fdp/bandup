package com.bandup.modules.practice.speaking.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.api.dto.TestPaper;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.practice.speaking.dto.response.RoomPlanResponse;
import com.bandup.modules.practice.speaking.entity.SpeakingSession;
import com.bandup.modules.practice.speaking.enumType.SpeakingMode;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

class RoomScriptPolicyTest {
    private static final JsonMapper JSON = JsonMapper.shared();

    private final RoomScriptPolicy policy = new RoomScriptPolicy();

    private static SpeakingSession session(ExamCode exam, SpeakingMode mode) {
        var session = new SpeakingSession();
        session.setUserId(UUID.randomUUID());
        session.setExamCode(com.bandup.modules.practice.enumType.ExamCode.valueOf(exam.name()));
        session.setMode(mode);
        session.setVoice("en-US-JennyNeural");
        session.setMaxSeconds(900);
        return session;
    }

    private static TestPaper paper(ExamCode exam, TestPaper.Section... sections) {
        return new TestPaper(
                UUID.randomUUID(),
                exam,
                TestKind.SKILL,
                "Test",
                null,
                900,
                false,
                List.of(sections));
    }

    private static TestPaper.Section section(String part, TestPaper.Group... groups) {
        return new TestPaper.Section(
                UUID.randomUUID(),
                Skill.SPEAKING,
                part,
                null,
                null,
                null,
                null,
                List.of(),
                List.of(groups));
    }

    private static TestPaper.Group group(QuestionType type, TestPaper.Question... questions) {
        return new TestPaper.Group(
                UUID.randomUUID(), type, null, null, List.of(), List.of(), List.of(questions));
    }

    private static TestPaper.Question question(String text, String... options) {
        return new TestPaper.Question(
                UUID.randomUUID(),
                1,
                BigDecimal.ONE,
                text,
                Arrays.stream(options).map(option -> new TestPaper.Option("A", option)).toList(),
                List.of());
    }

    private static TestPaper vstep() {
        return paper(
                ExamCode.VSTEP,
                section(
                        "SPEAKING_PART_1",
                        group(
                                QuestionType.SPEAKING_INTERACTION,
                                question("Where do you **live**?"),
                                question("Do you like it?")),
                        group(QuestionType.SPEAKING_INTERACTION, question("Do you cook?"))),
                section(
                        "SPEAKING_PART_2",
                        group(
                                QuestionType.SPEAKING_SOLUTION,
                                question(
                                        "Your street is dirty.",
                                        "More bins",
                                        "*Fines*",
                                        "Clean-up days"))),
                section(
                        "SPEAKING_PART_3",
                        group(
                                QuestionType.SPEAKING_TOPIC,
                                question(
                                        "Reading is good.\n\n- Memory\n- Your own idea\n\n1. Who reads?\n2. Why?"))));
    }

    private static List<String> says(RoomPlanResponse plan) {
        return plan.parts().stream()
                .flatMap(part -> part.turns().stream())
                .map(RoomPlanResponse.Turn::say)
                .toList();
    }

    @Test
    void aWholeVstepExam() {
        var plan =
                policy.plan(session(ExamCode.VSTEP, SpeakingMode.EXAM), vstep(), false, List.of());
        assertThat(plan.parts())
                .extracting(RoomPlanResponse.Part::seconds)
                .containsExactly(180, 240, 300);
        assertThat(plan.parts()).extracting(RoomPlanResponse.Part::number).containsExactly(1, 2, 3);
        // Twelve minutes, and room for the goodbye before the session ends.
        assertThat(plan.parts().stream().mapToInt(RoomPlanResponse.Part::seconds).sum())
                .isEqualTo(720);

        var first = plan.parts().getFirst();
        assertThat(first.card()).isNull();
        assertThat(first.turns())
                .extracting(RoomPlanResponse.Turn::say)
                .containsExactly(
                        "Hello, and welcome to the speaking test. This is part one. I'm going to ask"
                                + " you some questions about two topics.",
                        "Where do you live?",
                        "Do you like it?",
                        "Now let's talk about something else. Do you cook?");
        assertThat(first.turns())
                .extracting(RoomPlanResponse.Turn::answerSeconds)
                .containsExactly(null, 40, 40, 40);

        var second = plan.parts().get(1);
        assertThat(second.turns().getFirst().say())
                .isEqualTo(
                        "Thank you. Now let's move on to part two. Here is the situation. Your"
                                + " street is dirty.");
        assertThat(second.card())
                .isEqualTo(
                        new RoomPlanResponse.Card(
                                "Situation",
                                "Your street is dirty.",
                                List.of("More bins", "Fines", "Clean-up days"),
                                List.of()));
        assertThat(second.turns().get(1).prepareSeconds()).isEqualTo(60);

        var third = plan.parts().get(2);
        assertThat(third.card().ideas()).containsExactly("Memory", "Your own idea");
        assertThat(third.turns())
                .extracting(RoomPlanResponse.Turn::say)
                .endsWith("Who reads?", "Why?")
                .noneMatch(line -> line.contains("Memory") || line.contains("1."));
    }

    @Test
    void ieltsHasACueCardAndADiscussion() {
        var plan =
                policy.plan(
                        session(ExamCode.IELTS, SpeakingMode.EXAM),
                        paper(
                                ExamCode.IELTS,
                                section(
                                        "SPEAKING_PART_2",
                                        group(
                                                QuestionType.SPEAKING_PART2,
                                                question(
                                                        "Describe a place.\n\nYou should say:\n\n- where\n- why"))),
                                section(
                                        "SPEAKING_PART_3",
                                        group(
                                                QuestionType.SPEAKING_PART3,
                                                question("Do cities grow?"),
                                                question(" ")))),
                        false,
                        List.of());
        assertThat(plan.parts()).extracting(RoomPlanResponse.Part::number).containsExactly(1, 2);
        assertThat(plan.parts().getFirst().card().text())
                .isEqualTo("Describe a place. You should say:");
        assertThat(plan.parts().getFirst().card().ideas()).containsExactly("where", "why");
        // A question without words is not asked.
        assertThat(plan.parts().get(1).turns()).hasSize(2);
        // Three to four minutes with one to prepare, as IELTS publishes it.
        assertThat(plan.parts().getFirst().seconds()).isEqualTo(240);
    }

    @Test
    void practiceHasNoWindowsAndAFriendlierVoice() {
        var plan =
                policy.plan(
                        session(ExamCode.VSTEP, SpeakingMode.PRACTICE), vstep(), true, List.of());
        assertThat(plan.parts()).extracting(RoomPlanResponse.Part::seconds).containsOnlyNulls();
        assertThat(says(plan).getFirst()).startsWith("Hello, nice to meet you.");
        assertThat(plan.resumed()).isTrue();
        assertThat(plan.closing()).contains("practice");
    }

    @Test
    void longTextsStayWithinWhatTheRoomAccepts() {
        String text = "word ".repeat(2000);
        var plan =
                policy.plan(
                        session(ExamCode.VSTEP, SpeakingMode.EXAM),
                        paper(
                                ExamCode.VSTEP,
                                section(
                                        "SPEAKING_PART_1",
                                        group(QuestionType.SPEAKING_INTERACTION, question(text))),
                                section(
                                        "SPEAKING_PART_2",
                                        group(
                                                QuestionType.SPEAKING_SOLUTION,
                                                question(text, text, "b")))),
                        false,
                        List.of());
        assertThat(says(plan)).allMatch(line -> line.length() <= 2000);
        // Nobody reads two thousand words aloud.
        assertThat(plan.parts().get(1).turns().getFirst().say())
                .endsWith("Please read the situation.");
        assertThat(plan.parts().get(1).card().text())
                .hasSizeLessThanOrEqualTo(4000)
                .endsWith("word");
        assertThat(plan.parts().get(1).card().options().getFirst()).hasSizeLessThanOrEqualTo(500);
    }

    @ParameterizedTest
    @EnumSource(ExamCode.class)
    void everyPartOfBothExamsIsKnown(ExamCode exam) {
        var code = com.bandup.modules.practice.enumType.ExamCode.valueOf(exam.name());
        for (int part = 1; part <= 3; part++)
            assertThat(RoomScriptPolicy.knows(code, "SPEAKING_PART_" + part)).isTrue();
        assertThat(RoomScriptPolicy.knows(code, "WRITING_TASK_1")).isFalse();
    }

    /** ai-service reads the same file. */
    @Test
    void theContractHasThisShape() throws Exception {
        var sample =
                JSON.readTree(
                        Files.readString(
                                Path.of("../ai-service/tests/contract/speaking-room.json")));
        var plan = JSON.treeToValue(sample.path("plan"), RoomPlanResponse.class);
        assertThat(JSON.<JsonNode>valueToTree(plan)).isEqualTo(sample.path("plan"));
    }

    /** Saying a question again takes as long as the first time. */
    @ParameterizedTest
    @CsvSource({
        "VSTEP, EXAM, SPEAKING_PART_1, true, 40",
        "VSTEP, PRACTICE, SPEAKING_PART_1, true, 60",
        "VSTEP, EXAM, SPEAKING_PART_2, true, 120",
        "VSTEP, EXAM, SPEAKING_PART_3, true, 180",
        "VSTEP, EXAM, SPEAKING_PART_3, false, 45",
        "VSTEP, PRACTICE, SPEAKING_PART_3, false, 60",
        "IELTS, EXAM, SPEAKING_PART_2, true, 120",
        "IELTS, EXAM, SPEAKING_PART_3, true, 60",
        "IELTS, PRACTICE, SPEAKING_PART_3, false, 90",
    })
    void howLongAnAnswerMayBe(
            com.bandup.modules.practice.enumType.ExamCode exam,
            SpeakingMode mode,
            String part,
            boolean first,
            int seconds) {
        assertThat(RoomScriptPolicy.answerSeconds(exam, mode, part, first)).isEqualTo(seconds);
    }
}
