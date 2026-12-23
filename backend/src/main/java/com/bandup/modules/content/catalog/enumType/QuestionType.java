package com.bandup.modules.content.catalog.enumType;

import static com.bandup.modules.content.catalog.enumType.QuestionType.Shape.MANY;
import static com.bandup.modules.content.catalog.enumType.QuestionType.Shape.ONE;
import static com.bandup.modules.content.catalog.enumType.QuestionType.Shape.OPEN;
import static com.bandup.modules.content.catalog.enumType.QuestionType.Shape.TEXT;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** The first 18 names come from the IELTS backend this replaces; the last five are VSTEP. */
@Getter
@RequiredArgsConstructor
public enum QuestionType {
    MCQ_SINGLE(ONE, 1),
    MULTI_RESPONSE(MANY, 1),
    TRUE_FALSE_NOT_GIVEN(ONE, 1),
    YES_NO_NOT_GIVEN(ONE, 1),
    MATCHING_HEADINGS(ONE, 1),
    MATCHING_INFORMATION(ONE, 1),
    MATCHING_FEATURES(ONE, 1),
    MATCHING_SENTENCE_ENDINGS(ONE, 1),
    SENTENCE_COMPLETION(TEXT, 1),
    COMPLETION(TEXT, 1),
    SHORT_ANSWER(TEXT, 1),
    DIAGRAM_LABELING(TEXT, 1),
    WRITING_TASK1_ACADEMIC(OPEN, 1),
    WRITING_TASK1_GENERAL(OPEN, 1),
    WRITING_TASK2(OPEN, 2),
    SPEAKING_PART1(OPEN, 0),
    SPEAKING_PART2(OPEN, 0),
    SPEAKING_PART3(OPEN, 0),
    WRITING_LETTER(OPEN, 1),
    WRITING_ESSAY(OPEN, 2),
    SPEAKING_INTERACTION(OPEN, 0),
    SPEAKING_SOLUTION(OPEN, 0),
    SPEAKING_TOPIC(OPEN, 0);

    public enum Shape {
        /** Exactly one correct option. */
        ONE,
        /** Several correct options; each takes a question number and earns the points. */
        MANY,
        /** Any of the listed spellings is correct. */
        TEXT,
        /** Written or spoken, graded elsewhere. */
        OPEN
    }

    private final Shape shape;
    private final int points;

    public int pointsFor(int answerCount) {
        return shape == MANY ? points * answerCount : points;
    }
}
