package com.bandup.modules.content.catalog.policy;

import static com.bandup.modules.content.catalog.enumType.QuestionType.MCQ_SINGLE;
import static com.bandup.modules.content.catalog.enumType.QuestionType.SPEAKING_INTERACTION;
import static com.bandup.modules.content.catalog.enumType.QuestionType.SPEAKING_SOLUTION;
import static com.bandup.modules.content.catalog.enumType.QuestionType.SPEAKING_TOPIC;
import static com.bandup.modules.content.catalog.enumType.QuestionType.WRITING_ESSAY;
import static com.bandup.modules.content.catalog.enumType.QuestionType.WRITING_LETTER;
import static com.bandup.modules.content.catalog.enumType.Skill.LISTENING;
import static com.bandup.modules.content.catalog.enumType.Skill.READING;
import static com.bandup.modules.content.catalog.enumType.Skill.SPEAKING;
import static com.bandup.modules.content.catalog.enumType.Skill.WRITING;

import com.bandup.modules.content.catalog.entity.ExamTest;
import com.bandup.modules.content.catalog.enumType.ExamCode;

import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;

/**
 * VSTEP 3-5. ULIS publishes 35 listening questions in three parts; the 8/12/15 split comes from a
 * sample paper of Can Tho University (see the BAND-20 design).
 */
@Component
public class VstepExamPolicy extends ExamPolicy {
    VstepExamPolicy() {
        super(
                ExamCode.VSTEP,
                List.of(
                        new Part("LISTENING_PART_1", LISTENING, 8, 8, Set.of(MCQ_SINGLE)),
                        new Part("LISTENING_PART_2", LISTENING, 12, 12, Set.of(MCQ_SINGLE)),
                        new Part("LISTENING_PART_3", LISTENING, 15, 15, Set.of(MCQ_SINGLE)),
                        new Part("READING_PASSAGE_1", READING, 10, 10, Set.of(MCQ_SINGLE)),
                        new Part("READING_PASSAGE_2", READING, 10, 10, Set.of(MCQ_SINGLE)),
                        new Part("READING_PASSAGE_3", READING, 10, 10, Set.of(MCQ_SINGLE)),
                        new Part("READING_PASSAGE_4", READING, 10, 10, Set.of(MCQ_SINGLE)),
                        new Part("WRITING_TASK_1", WRITING, 1, 1, Set.of(WRITING_LETTER)),
                        new Part("WRITING_TASK_2", WRITING, 1, 1, Set.of(WRITING_ESSAY)),
                        new Part("SPEAKING_PART_1", SPEAKING, 3, 6, Set.of(SPEAKING_INTERACTION)),
                        new Part("SPEAKING_PART_2", SPEAKING, 1, 1, Set.of(SPEAKING_SOLUTION)),
                        new Part(
                                "SPEAKING_PART_3",
                                SPEAKING,
                                1,
                                Integer.MAX_VALUE,
                                Set.of(SPEAKING_TOPIC))));
    }

    @Override
    protected void check(ExamTest test, boolean complete, Set<Problem> problems) {
        for (int s = 0; s < test.getSections().size(); s++) {
            var section = test.getSections().get(s);
            String path = "sections[" + s + "]";
            // Two topics.
            if (complete
                    && "SPEAKING_PART_1".equals(section.getPartCode())
                    && section.getGroups().size() != 2)
                problems.add(new Problem(path, "GROUP_COUNT"));
            for (int g = 0; g < section.getGroups().size(); g++) {
                var group = section.getGroups().get(g);
                int expected =
                        switch (group.getQuestionType()) {
                            case MCQ_SINGLE -> 4;
                            case SPEAKING_SOLUTION -> 3;
                            default -> -1;
                        };
                for (int q = 0; expected > 0 && q < group.getQuestions().size(); q++)
                    if (optionKeys(group, group.getQuestions().get(q)).size() != expected)
                        problems.add(
                                new Problem(
                                        path + ".groups[" + g + "].questions[" + q + "]",
                                        "OPTIONS"));
            }
        }
    }
}
