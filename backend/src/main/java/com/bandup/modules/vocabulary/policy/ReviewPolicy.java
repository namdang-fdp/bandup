package com.bandup.modules.vocabulary.policy;

import com.bandup.modules.vocabulary.enumType.ReviewRating;
import com.bandup.modules.vocabulary.enumType.ReviewStatus;

/** Decides what one answer does to one direction of a word. */
public final class ReviewPolicy {
    private ReviewPolicy() {}

    public static ReviewStatus next(ReviewStatus current, ReviewRating rating) {
        if (rating != ReviewRating.AGAIN) return ReviewStatus.REVIEW;
        return switch (current) {
            case NEW, LEARNING -> ReviewStatus.LEARNING;
            case REVIEW, RELEARNING -> ReviewStatus.RELEARNING;
        };
    }
}
