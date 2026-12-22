package com.bandup.modules.identity.enumType;

public enum TargetExam {
    VSTEP("B1|B2|C1"),
    IELTS("[1-8]\\.[05]|9\\.0");

    private final String levels;

    TargetExam(String levels) {
        this.levels = levels;
    }

    /** A learner's goal only; the exam adapters in content own real scoring scales. */
    public boolean accepts(String level) {
        return level.matches(levels);
    }
}
