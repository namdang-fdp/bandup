package com.bandup.modules.content.generation.policy;

import com.bandup.modules.content.catalog.dto.response.ExamPartResponse;
import com.bandup.modules.content.catalog.enumType.QuestionType;

import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * What to ask AI for: exactly what the part has in a whole exam. Where the exam leaves the number
 * of questions open, the usual one is here.
 */
public record PartPlanPolicy(
        int minQuestions, int maxQuestions, int minutes, List<QuestionType> questionTypes) {
    /** AI draws no pictures, and IELTS here is Academic. */
    private static final Set<QuestionType> NEVER =
            Set.of(QuestionType.DIAGRAM_LABELING, QuestionType.WRITING_TASK1_GENERAL);

    /** The same as in frontend/src/lib/exam/exam-structure.ts. */
    private static final Map<String, Integer> MINUTES =
            Map.ofEntries(
                    Map.entry("VSTEP LISTENING_PART_1", 10),
                    Map.entry("VSTEP LISTENING_PART_2", 13),
                    Map.entry("VSTEP LISTENING_PART_3", 17),
                    Map.entry("VSTEP SPEAKING_PART_1", 3),
                    Map.entry("IELTS LISTENING_PART_1", 7),
                    Map.entry("IELTS SPEAKING_PART_1", 5));

    public static PartPlanPolicy of(ExamPartResponse part, boolean vstep) {
        int min = part.minQuestions();
        int max = part.maxQuestions();
        if (max == Integer.MAX_VALUE) {
            if (part.code().startsWith("READING")) {
                min = 13;
                max = 14;
            } else {
                // One topic with its own questions in VSTEP, questions of the examiner in IELTS.
                min = vstep ? 1 : 4;
                max = vstep ? 1 : 6;
            }
        } else if (min < max) {
            min = max;
        }
        return new PartPlanPolicy(
                min,
                max,
                minutes(part.code(), vstep),
                // In a fixed order: the same request id must bring the same input.
                part.questionTypes().stream()
                        .filter(type -> !NEVER.contains(type))
                        .sorted()
                        .toList());
    }

    private static int minutes(String code, boolean vstep) {
        int usual =
                switch (code.split("_", 2)[0]) {
                    case "LISTENING" -> 8;
                    case "READING" -> vstep ? 15 : 20;
                    case "WRITING" -> code.endsWith("1") ? 20 : 40;
                    default -> code.endsWith("2") ? 4 : 5;
                };
        return MINUTES.getOrDefault((vstep ? "VSTEP " : "IELTS ") + code, usual);
    }

    public boolean allows(int questions) {
        return questions >= minQuestions && questions <= maxQuestions;
    }
}
