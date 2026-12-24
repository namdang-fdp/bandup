package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.vocabulary.enumType.ReviewRating;
import com.bandup.modules.vocabulary.enumType.ReviewStatus;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

class ReviewPolicyTest {
    @ParameterizedTest
    @CsvSource({
        "NEW, LEARNING",
        "LEARNING, LEARNING",
        "REVIEW, RELEARNING",
        "RELEARNING, RELEARNING"
    })
    void aWrongAnswerGoesBackToLearning(ReviewStatus current, ReviewStatus next) {
        assertThat(ReviewPolicy.next(current, ReviewRating.AGAIN)).isEqualTo(next);
    }

    @ParameterizedTest
    @EnumSource
    void aRightAnswerIsRemembered(ReviewStatus current) {
        for (var rating :
                new ReviewRating[] {ReviewRating.HARD, ReviewRating.GOOD, ReviewRating.EASY})
            assertThat(ReviewPolicy.next(current, rating)).isEqualTo(ReviewStatus.REVIEW);
    }
}
