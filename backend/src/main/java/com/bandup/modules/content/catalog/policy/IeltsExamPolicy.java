package com.bandup.modules.content.catalog.policy;

import static com.bandup.modules.content.catalog.enumType.QuestionType.COMPLETION;
import static com.bandup.modules.content.catalog.enumType.QuestionType.DIAGRAM_LABELING;
import static com.bandup.modules.content.catalog.enumType.QuestionType.MATCHING_FEATURES;
import static com.bandup.modules.content.catalog.enumType.QuestionType.MATCHING_HEADINGS;
import static com.bandup.modules.content.catalog.enumType.QuestionType.MATCHING_INFORMATION;
import static com.bandup.modules.content.catalog.enumType.QuestionType.MATCHING_SENTENCE_ENDINGS;
import static com.bandup.modules.content.catalog.enumType.QuestionType.MCQ_SINGLE;
import static com.bandup.modules.content.catalog.enumType.QuestionType.MULTI_RESPONSE;
import static com.bandup.modules.content.catalog.enumType.QuestionType.SENTENCE_COMPLETION;
import static com.bandup.modules.content.catalog.enumType.QuestionType.SHORT_ANSWER;
import static com.bandup.modules.content.catalog.enumType.QuestionType.SPEAKING_PART1;
import static com.bandup.modules.content.catalog.enumType.QuestionType.SPEAKING_PART2;
import static com.bandup.modules.content.catalog.enumType.QuestionType.SPEAKING_PART3;
import static com.bandup.modules.content.catalog.enumType.QuestionType.TRUE_FALSE_NOT_GIVEN;
import static com.bandup.modules.content.catalog.enumType.QuestionType.WRITING_TASK1_ACADEMIC;
import static com.bandup.modules.content.catalog.enumType.QuestionType.WRITING_TASK1_GENERAL;
import static com.bandup.modules.content.catalog.enumType.QuestionType.WRITING_TASK2;
import static com.bandup.modules.content.catalog.enumType.QuestionType.YES_NO_NOT_GIVEN;
import static com.bandup.modules.content.catalog.enumType.Skill.LISTENING;
import static com.bandup.modules.content.catalog.enumType.Skill.READING;
import static com.bandup.modules.content.catalog.enumType.Skill.SPEAKING;
import static com.bandup.modules.content.catalog.enumType.Skill.WRITING;

import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.QuestionType;

import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

/** IELTS with Academic reading: 40 questions over three passages, split freely between them. */
@Component
public class IeltsExamPolicy extends ExamPolicy {
    private static final int READING_QUESTIONS = 40;
    private static final int ANY = Integer.MAX_VALUE;
    private static final Set<QuestionType> HEARD =
            Set.of(
                    MCQ_SINGLE,
                    MULTI_RESPONSE,
                    MATCHING_INFORMATION,
                    MATCHING_FEATURES,
                    MATCHING_SENTENCE_ENDINGS,
                    SENTENCE_COMPLETION,
                    COMPLETION,
                    SHORT_ANSWER,
                    DIAGRAM_LABELING);
    private static final Set<QuestionType> READ =
            Set.of(
                    MCQ_SINGLE,
                    MULTI_RESPONSE,
                    TRUE_FALSE_NOT_GIVEN,
                    YES_NO_NOT_GIVEN,
                    MATCHING_HEADINGS,
                    MATCHING_INFORMATION,
                    MATCHING_FEATURES,
                    MATCHING_SENTENCE_ENDINGS,
                    SENTENCE_COMPLETION,
                    COMPLETION,
                    SHORT_ANSWER,
                    DIAGRAM_LABELING);

    IeltsExamPolicy() {
        super(
                ExamCode.IELTS,
                List.of(
                        new Part("LISTENING_PART_1", LISTENING, 10, 10, HEARD),
                        new Part("LISTENING_PART_2", LISTENING, 10, 10, HEARD),
                        new Part("LISTENING_PART_3", LISTENING, 10, 10, HEARD),
                        new Part("LISTENING_PART_4", LISTENING, 10, 10, HEARD),
                        new Part("READING_PASSAGE_1", READING, 1, ANY, READ),
                        new Part("READING_PASSAGE_2", READING, 1, ANY, READ),
                        new Part("READING_PASSAGE_3", READING, 1, ANY, READ),
                        new Part(
                                "WRITING_TASK_1",
                                WRITING,
                                1,
                                1,
                                Set.of(WRITING_TASK1_ACADEMIC, WRITING_TASK1_GENERAL)),
                        new Part("WRITING_TASK_2", WRITING, 1, 1, Set.of(WRITING_TASK2)),
                        new Part("SPEAKING_PART_1", SPEAKING, 1, ANY, Set.of(SPEAKING_PART1)),
                        new Part("SPEAKING_PART_2", SPEAKING, 1, 1, Set.of(SPEAKING_PART2)),
                        new Part("SPEAKING_PART_3", SPEAKING, 1, ANY, Set.of(SPEAKING_PART3))));
    }

    @Override
    protected void check(ExamTest test, boolean complete, Set<Problem> problems) {
        var reading = test.getSections().stream().filter(s -> s.getSkill() == READING).toList();
        if (complete
                && !reading.isEmpty()
                && reading.stream().mapToInt(ExamPolicy::questionCount).sum() != READING_QUESTIONS)
            problems.add(new Problem("", "QUESTION_COUNT"));
    }
}
