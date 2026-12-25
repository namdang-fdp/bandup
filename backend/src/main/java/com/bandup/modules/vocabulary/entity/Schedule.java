package com.bandup.modules.vocabulary.entity;

import com.bandup.modules.vocabulary.enumType.ReviewStatus;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Where one direction of a word stands after some answers.
 *
 * @param stability days until the chance to remember falls to 90%; null before the first answer
 * @param difficulty 1 is easy, 10 is hard; null before the first answer
 */
public record Schedule(
        ReviewStatus state,
        BigDecimal stability,
        BigDecimal difficulty,
        int reps,
        int lapses,
        Instant lastReviewedAt,
        Instant dueAt) {
    /** A word nobody has answered yet. */
    public static Schedule startingAt(Instant dueAt) {
        return new Schedule(ReviewStatus.NEW, null, null, 0, 0, null, dueAt);
    }
}
