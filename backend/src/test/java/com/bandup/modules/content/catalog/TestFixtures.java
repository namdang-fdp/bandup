package com.bandup.modules.content.catalog;

import com.bandup.modules.content.catalog.dto.request.SaveTestRequest;
import com.bandup.modules.content.catalog.entity.AnswerKey;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.Explanation;
import com.bandup.modules.content.catalog.entity.GroupContent;
import com.bandup.modules.content.catalog.entity.MediaAsset;
import com.bandup.modules.content.catalog.entity.Option;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionGroup;
import com.bandup.modules.content.catalog.entity.QuestionPrompt;
import com.bandup.modules.content.catalog.entity.SectionContent;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.QuestionType.Shape;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Complete, valid tests. Every word is made up here; nothing is copied from a real paper. */
public final class TestFixtures {
    private TestFixtures() {}

    private record Block(QuestionType type, int questions) {}

    private record Part(String code, Block... blocks) {}

    private static final List<Part> VSTEP =
            List.of(
                    new Part("LISTENING_PART_1", new Block(QuestionType.MCQ_SINGLE, 8)),
                    new Part(
                            "LISTENING_PART_2",
                            new Block(QuestionType.MCQ_SINGLE, 4),
                            new Block(QuestionType.MCQ_SINGLE, 4),
                            new Block(QuestionType.MCQ_SINGLE, 4)),
                    new Part("LISTENING_PART_3", new Block(QuestionType.MCQ_SINGLE, 15)),
                    new Part("READING_PASSAGE_1", new Block(QuestionType.MCQ_SINGLE, 10)),
                    new Part("READING_PASSAGE_2", new Block(QuestionType.MCQ_SINGLE, 10)),
                    new Part("READING_PASSAGE_3", new Block(QuestionType.MCQ_SINGLE, 10)),
                    new Part("READING_PASSAGE_4", new Block(QuestionType.MCQ_SINGLE, 10)),
                    new Part("WRITING_TASK_1", new Block(QuestionType.WRITING_LETTER, 1)),
                    new Part("WRITING_TASK_2", new Block(QuestionType.WRITING_ESSAY, 1)),
                    new Part(
                            "SPEAKING_PART_1",
                            new Block(QuestionType.SPEAKING_INTERACTION, 3),
                            new Block(QuestionType.SPEAKING_INTERACTION, 3)),
                    new Part("SPEAKING_PART_2", new Block(QuestionType.SPEAKING_SOLUTION, 1)),
                    new Part("SPEAKING_PART_3", new Block(QuestionType.SPEAKING_TOPIC, 1)));

    private static final List<Part> IELTS =
            List.of(
                    new Part("LISTENING_PART_1", new Block(QuestionType.COMPLETION, 10)),
                    new Part(
                            "LISTENING_PART_2",
                            new Block(QuestionType.DIAGRAM_LABELING, 5),
                            new Block(QuestionType.MATCHING_FEATURES, 5)),
                    new Part(
                            "LISTENING_PART_3",
                            new Block(QuestionType.MULTI_RESPONSE, 1),
                            new Block(QuestionType.MCQ_SINGLE, 8)),
                    new Part("LISTENING_PART_4", new Block(QuestionType.SENTENCE_COMPLETION, 10)),
                    new Part(
                            "READING_PASSAGE_1",
                            new Block(QuestionType.TRUE_FALSE_NOT_GIVEN, 7),
                            new Block(QuestionType.SHORT_ANSWER, 7)),
                    new Part("READING_PASSAGE_2", new Block(QuestionType.MATCHING_HEADINGS, 13)),
                    new Part("READING_PASSAGE_3", new Block(QuestionType.YES_NO_NOT_GIVEN, 13)),
                    new Part("WRITING_TASK_1", new Block(QuestionType.WRITING_TASK1_ACADEMIC, 1)),
                    new Part("WRITING_TASK_2", new Block(QuestionType.WRITING_TASK2, 1)),
                    new Part("SPEAKING_PART_1", new Block(QuestionType.SPEAKING_PART1, 4)),
                    new Part("SPEAKING_PART_2", new Block(QuestionType.SPEAKING_PART2, 1)),
                    new Part("SPEAKING_PART_3", new Block(QuestionType.SPEAKING_PART3, 4)));

    /** The skill is ignored for FULL. PART takes the first part of the skill. */
    public static ExamTest vstep(TestKind kind, Skill skill) {
        return test(ExamCode.VSTEP, VSTEP, kind, skill);
    }

    public static ExamTest ielts(TestKind kind, Skill skill) {
        return test(ExamCode.IELTS, IELTS, kind, skill);
    }

    private static ExamTest test(ExamCode exam, List<Part> parts, TestKind kind, Skill skill) {
        var test = new ExamTest();
        test.setExamCode(exam);
        test.setKind(kind);
        test.setTitle("Bộ đề tự soạn " + exam);
        test.setDescription("Dùng cho kiểm thử");
        test.setDurationSeconds(3600);
        test.setSourceType(SourceType.COMMUNITY);
        test.setSourceRef("Tự soạn");
        test.setTopic(TestTopic.ENVIRONMENT);
        test.setDifficulty(TestDifficulty.MEDIUM);
        test.setCreatedBy(UUID.randomUUID());
        List<TestSection> sections = new ArrayList<>();
        Skill current = null;
        int number = 1;
        for (var part : parts) {
            var partSkill = Skill.valueOf(part.code().split("_")[0]);
            if (kind != TestKind.FULL && partSkill != skill) continue;
            if (partSkill != current) number = 1;
            current = partSkill;
            var section = section(part, partSkill, number);
            for (var group : section.getGroups())
                number += group.getQuestions().size() * slots(group.getQuestionType());
            sections.add(section);
            if (kind == TestKind.PART) break;
        }
        test.replaceSections(sections);
        return test;
    }

    private static int slots(QuestionType type) {
        return type.getShape() == Shape.MANY ? 2 : 1;
    }

    private static TestSection section(Part part, Skill skill, int number) {
        var section = new TestSection();
        section.setSkill(skill);
        section.setPartCode(part.code());
        section.setTitle(part.code());
        section.setInstructions("Follow the instructions.");
        section.setDurationSeconds(600);
        if (skill == Skill.READING)
            section.setContent(new SectionContent("# Bài đọc\n\nA **short** passage.", null));
        if (skill == Skill.LISTENING) {
            section.setContent(new SectionContent(null, "Hello, and welcome."));
            section.addMedia(audio());
        }
        for (var block : part.blocks()) {
            var group = group(block.type(), block.questions(), number);
            section.addGroup(group);
            number += block.questions() * slots(block.type());
        }
        return section;
    }

    /** MULTI_RESPONSE questions have two answers, so each takes two numbers. */
    public static QuestionGroup group(QuestionType type, int questions, int number) {
        var group = new QuestionGroup();
        group.setQuestionType(type);
        group.setInstructions("Answer every question.");
        boolean matching = type.name().startsWith("MATCHING_");
        group.setContent(
                new GroupContent("Shared text", matching ? options(5) : null, "Group transcript"));
        if (type == QuestionType.DIAGRAM_LABELING) group.addMedia(image());
        for (int i = 0; i < questions; i++) {
            var question = question(type, number);
            group.addQuestion(question);
            number += slots(type);
        }
        return group;
    }

    public static Question question(QuestionType type, int number) {
        var question = new Question();
        question.setNumber(number);
        List<Option> own =
                switch (type) {
                    case MCQ_SINGLE -> options(4);
                    case MULTI_RESPONSE -> options(5);
                    case SPEAKING_SOLUTION -> options(3);
                    default -> null;
                };
        question.setPrompt(new QuestionPrompt("Question " + number, own));
        List<String> answers =
                switch (type.getShape()) {
                    case ONE ->
                            List.of(
                                    switch (type) {
                                        case TRUE_FALSE_NOT_GIVEN -> "TRUE";
                                        case YES_NO_NOT_GIVEN -> "NOT_GIVEN";
                                        default -> "B";
                                    });
                    case MANY -> List.of("A", "C");
                    case TEXT -> List.of("colour", "color");
                    case OPEN -> List.of();
                };
        if (!answers.isEmpty()) {
            question.setAnswerKey(new AnswerKey(answers));
            question.setExplanation(new Explanation("Vì bài nói vậy.", "The text says so."));
        }
        question.setPoints(BigDecimal.valueOf(type.pointsFor(answers.size())));
        return question;
    }

    public static List<Option> options(int count) {
        return "ABCDEFGH"
                .substring(0, count)
                .chars()
                .mapToObj(c -> new Option(String.valueOf((char) c), "Choice " + (char) c))
                .toList();
    }

    public static MediaAsset audio() {
        return new MediaAsset(
                MediaKind.AUDIO, "media/content-audio/" + UUID.randomUUID(), "audio/mpeg", 9L);
    }

    public static MediaAsset image() {
        return new MediaAsset(
                MediaKind.IMAGE, "media/content-image/" + UUID.randomUUID(), "image/png", 9L);
    }

    /** The same test as a reviewer sends it, without media. */
    public static SaveTestRequest toRequest(ExamTest test) {
        return new SaveTestRequest(
                test.getExamCode(),
                test.getKind(),
                test.getTitle(),
                test.getDescription(),
                test.getDurationSeconds(),
                test.getSourceType(),
                test.getSourceRef(),
                test.getTopic(),
                test.getDifficulty(),
                test.getSections().stream().map(TestFixtures::toRequest).toList(),
                test.getBook(),
                test.getBookTest());
    }

    private static SaveTestRequest.Section toRequest(TestSection section) {
        var content = section.getContent();
        return new SaveTestRequest.Section(
                section.getPartCode(),
                section.getTitle(),
                section.getInstructions(),
                section.getDurationSeconds(),
                content == null
                        ? null
                        : new SaveTestRequest.SectionContent(
                                content.passage(), content.transcript()),
                List.of(),
                section.getGroups().stream().map(TestFixtures::toRequest).toList(),
                section.getTopic());
    }

    private static SaveTestRequest.Group toRequest(QuestionGroup group) {
        var content = group.getContent();
        return new SaveTestRequest.Group(
                group.getQuestionType(),
                group.getInstructions(),
                new SaveTestRequest.GroupContent(
                        content.text(), toRequest(content.options()), content.transcript()),
                List.of(),
                group.getQuestions().stream().map(TestFixtures::toRequest).toList());
    }

    private static SaveTestRequest.Question toRequest(Question question) {
        var key = question.getAnswerKey();
        var explanation = question.getExplanation();
        return new SaveTestRequest.Question(
                question.getNumber(),
                new SaveTestRequest.Prompt(
                        question.getPrompt().text(), toRequest(question.getPrompt().options())),
                key == null ? List.of() : key.answers(),
                explanation == null
                        ? null
                        : new SaveTestRequest.Explanation(explanation.vi(), explanation.en()),
                List.of());
    }

    private static List<SaveTestRequest.Option> toRequest(List<Option> options) {
        return options == null
                ? null
                : options.stream()
                        .map(option -> new SaveTestRequest.Option(option.key(), option.text()))
                        .toList();
    }
}
