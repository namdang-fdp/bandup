package com.bandup.modules.content.catalog.policy;

import com.bandup.modules.content.catalog.dto.response.ExamPartResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.entity.MediaAsset;
import com.bandup.modules.content.catalog.entity.Option;
import com.bandup.modules.content.catalog.entity.Question;
import com.bandup.modules.content.catalog.entity.QuestionGroup;
import com.bandup.modules.content.catalog.entity.TestSection;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.MediaKind;
import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.QuestionType.Shape;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestKind;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * The structure one exam demands of a test before it is published. Drafts may break every rule, so
 * nothing here may fail on a missing value.
 */
@RequiredArgsConstructor(access = AccessLevel.PROTECTED)
public abstract class ExamPolicy {
    /**
     * The path looks like {@code sections[0].groups[1].questions[2]}. It is the part code when a
     * part is missing, and empty when the whole test is at fault.
     */
    public record Problem(String path, String code) {}

    /** Question numbers a part must take; ignored for part practice. */
    protected record Part(String code, Skill skill, int min, int max, Set<QuestionType> types) {}

    /** Elsewhere a bare key is enough, such as the letter of a paragraph. */
    private static final Set<QuestionType> OPTIONS_WITH_TEXT =
            Set.of(
                    QuestionType.MCQ_SINGLE,
                    QuestionType.MULTI_RESPONSE,
                    QuestionType.SPEAKING_SOLUTION);

    @Getter private final ExamCode examCode;

    /** In the order of the paper. */
    private final List<Part> parts;

    public static ExamPolicy of(List<ExamPolicy> policies, ExamCode examCode) {
        return policies.stream()
                .filter(policy -> policy.examCode == examCode)
                .findFirst()
                .orElseThrow();
    }

    public List<ExamPartResponse> parts() {
        return parts.stream()
                .map(part ->
                        new ExamPartResponse(part.code(), part.min(), part.max(), part.types()))
                .toList();
    }

    /** Rules only this exam has. {@code complete} is false for part practice. */
    protected abstract void check(ExamTest test, boolean complete, Set<Problem> problems);

    public List<Problem> validate(ExamTest test) {
        Set<Problem> problems = new LinkedHashSet<>();
        boolean complete = test.getKind() != TestKind.PART;
        if (test.getDurationSeconds() == null) problems.add(new Problem("", "DURATION_MISSING"));
        checkParts(test, problems);
        Skill skill = null;
        Integer next = null;
        for (int i = 0; i < test.getSections().size(); i++) {
            var section = test.getSections().get(i);
            if (section.getSkill() != skill) next = complete ? 1 : null;
            skill = section.getSkill();
            next = checkSection(section, "sections[" + i + "]", next, complete, problems);
        }
        check(test, complete, problems);
        return List.copyOf(problems);
    }

    private void checkParts(ExamTest test, Set<Problem> problems) {
        Set<Part> seen = new HashSet<>();
        Part first = null;
        int last = -1;
        for (int i = 0; i < test.getSections().size(); i++) {
            String path = "sections[" + i + "]";
            Part part = part(test.getSections().get(i));
            if (part == null) {
                problems.add(new Problem(path, "PART_UNKNOWN"));
                continue;
            }
            if (first == null) first = part;
            int position = parts.indexOf(part);
            if (!seen.add(part)) problems.add(new Problem(path, "PART_DUPLICATED"));
            else if (!belongs(part, first, test.getKind()))
                problems.add(new Problem(path, "PART_EXTRA"));
            else if (position < last) problems.add(new Problem(path, "PART_ORDER"));
            last = Math.max(last, position);
        }
        if (first == null && test.getKind() != TestKind.FULL) {
            problems.add(new Problem("", "PART_MISSING"));
            return;
        }
        for (var part : parts)
            if (belongs(part, first, test.getKind()) && !seen.contains(part))
                problems.add(new Problem(part.code(), "PART_MISSING"));
    }

    /** The first known part tells which skill or part a smaller test is about. */
    private static boolean belongs(Part part, Part first, TestKind kind) {
        return switch (kind) {
            case FULL -> true;
            case SKILL -> part.skill() == first.skill();
            case PART -> part.equals(first);
        };
    }

    private Part part(TestSection section) {
        return parts.stream()
                .filter(part -> part.code().equals(section.getPartCode()))
                .findFirst()
                .orElse(null);
    }

    /** Returns the number the next question of the same skill must have, null for any. */
    private Integer checkSection(
            TestSection section,
            String path,
            Integer next,
            boolean complete,
            Set<Problem> problems) {
        var part = part(section);
        for (int g = 0; g < section.getGroups().size(); g++) {
            var group = section.getGroups().get(g);
            String groupPath = path + ".groups[" + g + "]";
            if (part != null && !part.types().contains(group.getQuestionType()))
                problems.add(new Problem(groupPath, "QUESTION_TYPE"));
            if (group.getQuestions().isEmpty())
                problems.add(new Problem(groupPath, "QUESTION_COUNT"));
            if (group.getQuestionType() == QuestionType.DIAGRAM_LABELING
                    && !has(group.getMedia(), MediaKind.IMAGE))
                problems.add(new Problem(groupPath, "IMAGE_MISSING"));
            for (int q = 0; q < group.getQuestions().size(); q++) {
                var question = group.getQuestions().get(q);
                String questionPath = groupPath + ".questions[" + q + "]";
                if (next != null && question.getNumber() != next)
                    problems.add(new Problem(questionPath, "NUMBERING"));
                // Carry on from the number found, so one slip is reported once.
                next = question.getNumber() + slots(group, question);
                checkQuestion(group, question, questionPath, problems);
            }
        }
        int count = questionCount(section);
        if (count < 1 || complete && part != null && (count < part.min() || count > part.max()))
            problems.add(new Problem(path, "QUESTION_COUNT"));
        if (section.getSkill() == Skill.LISTENING
                && !has(section.getMedia(), MediaKind.AUDIO)
                && (section.getGroups().isEmpty()
                        || !section.getGroups().stream()
                                .allMatch(group -> has(group.getMedia(), MediaKind.AUDIO))))
            problems.add(new Problem(path, "AUDIO_MISSING"));
        if (section.getSkill() == Skill.READING
                && (section.getContent() == null || blank(section.getContent().passage())))
            problems.add(new Problem(path, "PASSAGE_MISSING"));
        return next;
    }

    private static void checkQuestion(
            QuestionGroup group, Question question, String path, Set<Problem> problems) {
        var type = group.getQuestionType();
        var shape = type.getShape();
        List<String> keys = optionKeys(group, question);
        boolean choice = shape == Shape.ONE || shape == Shape.MANY;
        if (choice && keys.size() < 2
                || keys.stream().anyMatch(ExamPolicy::blank)
                || new HashSet<>(keys).size() < keys.size())
            problems.add(new Problem(path, "OPTIONS"));

        if (!has(question.getMedia(), MediaKind.IMAGE) && !has(group.getMedia(), MediaKind.IMAGE)) {
            var prompt = question.getPrompt();
            var shared = group.getContent();
            if ((prompt == null || blank(prompt.text()))
                    && (shared == null || blank(shared.text())))
                problems.add(new Problem(path, "PROMPT_MISSING"));
            if (OPTIONS_WITH_TEXT.contains(type)
                    && options(group, question).stream().anyMatch(option -> blank(option.text())))
                problems.add(new Problem(path, "OPTION_TEXT_MISSING"));
        }

        List<String> answers = answers(question);
        boolean counted =
                switch (shape) {
                    case ONE -> answers.size() == 1;
                    case MANY -> answers.size() >= 2;
                    case TEXT -> !answers.isEmpty();
                    case OPEN -> answers.isEmpty();
                };
        if (!counted
                || answers.stream().anyMatch(ExamPolicy::blank)
                || new HashSet<>(answers).size() < answers.size()
                || !keys.isEmpty() && !keys.containsAll(answers))
            problems.add(new Problem(path, "ANSWER"));
    }

    /** A question's own options, else those of its group. True/false questions have fixed ones. */
    protected static List<String> optionKeys(QuestionGroup group, Question question) {
        if (group.getQuestionType() == QuestionType.TRUE_FALSE_NOT_GIVEN)
            return List.of("TRUE", "FALSE", "NOT_GIVEN");
        if (group.getQuestionType() == QuestionType.YES_NO_NOT_GIVEN)
            return List.of("YES", "NO", "NOT_GIVEN");
        return options(group, question).stream()
                .map(option -> Objects.toString(option.key(), ""))
                .toList();
    }

    private static List<Option> options(QuestionGroup group, Question question) {
        List<Option> options = question.getPrompt() == null ? null : question.getPrompt().options();
        if ((options == null || options.isEmpty()) && group.getContent() != null)
            options = group.getContent().options();
        return options == null ? List.of() : options;
    }

    /** How many question numbers the section takes. */
    public static int questionCount(TestSection section) {
        return section.getGroups().stream()
                .flatMapToInt(group ->
                        group.getQuestions().stream().mapToInt(question -> slots(group, question)))
                .sum();
    }

    private static int slots(QuestionGroup group, Question question) {
        return group.getQuestionType().getShape() == Shape.MANY
                ? Math.max(1, answers(question).size())
                : 1;
    }

    private static List<String> answers(Question question) {
        var key = question.getAnswerKey();
        return key == null || key.answers() == null ? List.of() : key.answers();
    }

    private static boolean has(List<MediaAsset> media, MediaKind kind) {
        return media.stream().anyMatch(asset -> asset.getKind() == kind);
    }

    private static boolean blank(String text) {
        return text == null || text.isBlank();
    }
}
