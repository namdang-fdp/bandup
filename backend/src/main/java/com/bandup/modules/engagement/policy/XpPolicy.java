package com.bandup.modules.engagement.policy;

import com.bandup.modules.practice.api.dto.AttemptReport;

/** What studying is worth. A wrong answer is worth as much as a right one. */
public final class XpPolicy {
    /** The most one day can give. */
    public static final int DAY_MAX = 200;

    public static final int WORD = 1;
    public static final int SENTENCE = 2;
    public static final int QUESTION = 3;
    public static final int ESSAY = 40;
    private static final int SPEAKING = 10;

    private XpPolicy() {}

    public static int attempt(AttemptReport attempt) {
        return attempt.sections().stream()
                .mapToInt(section ->
                        perAnswer(section.skill())
                                * (int)
                                        section.questions().stream()
                                                .filter(AttemptReport.Question::answered)
                                                .count())
                .sum();
    }

    private static int perAnswer(String skill) {
        return switch (skill) {
            case "WRITING" -> ESSAY;
            case "SPEAKING" -> SPEAKING;
            default -> QUESTION;
        };
    }
}
