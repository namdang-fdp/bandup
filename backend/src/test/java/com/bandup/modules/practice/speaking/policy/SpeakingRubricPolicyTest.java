package com.bandup.modules.practice.speaking.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.enumType.ExamCode;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.util.stream.Stream;

class SpeakingRubricPolicyTest {
    /** The table of the rubric document, and what lies between its rows. */
    @ParameterizedTest
    @CsvSource({
        "0, 0, 0",
        "25, 1, 2",
        "50, 2, 3",
        "57.5, 3, 4",
        "65, 4, 5",
        "72.5, 5, 6",
        "80, 6, 6",
        "85, 7.5, 7",
        "90, 8.5, 7",
        "95, 9.5, 8",
        "99, 10, 9",
        "100, 10, 9",
    })
    void pronunciationComesFromTheAccuracy(double accuracy, BigDecimal vstep, BigDecimal ielts) {
        assertThat(SpeakingRubricPolicy.VSTEP.pronunciation(accuracy)).isEqualByComparingTo(vstep);
        assertThat(SpeakingRubricPolicy.IELTS.pronunciation(accuracy)).isEqualByComparingTo(ielts);
    }

    @Test
    void everyPronunciationScoreExistsInItsExam() {
        for (var rubric : SpeakingRubricPolicy.values())
            for (double accuracy = 0; accuracy <= 100; accuracy += 0.1)
                assertThat(rubric.allows(rubric.pronunciation(accuracy))).isTrue();
    }

    @ParameterizedTest
    @CsvSource({
        "6 6 6 6 6, 6.0",
        "6 6 6 6 7, 6.0",
        "6 6 6 7 7, 6.5",
        // 5.25 goes up.
        "5 5 5 6, 5.5",
        "6 7 6 7, 6.5",
        "0 0 0 0, 0.0",
    })
    void theMeanIsRoundedOnceToTheNearestHalf(String scores, BigDecimal expected) {
        var all = Stream.of(scores.split(" ")).map(BigDecimal::new).toList();
        assertThat(SpeakingRubricPolicy.VSTEP.overall(all)).isEqualTo(expected);
    }

    @Test
    void scoresOffTheScaleAreRefused() {
        assertThat(SpeakingRubricPolicy.VSTEP.allows(new BigDecimal("6.5"))).isTrue();
        assertThat(SpeakingRubricPolicy.VSTEP.allows(new BigDecimal("6.25"))).isFalse();
        assertThat(SpeakingRubricPolicy.VSTEP.allows(new BigDecimal("10.5"))).isFalse();
        assertThat(SpeakingRubricPolicy.IELTS.allows(new BigDecimal("6.5"))).isFalse();
        assertThat(SpeakingRubricPolicy.IELTS.allows(null)).isFalse();
        assertThat(SpeakingRubricPolicy.of(ExamCode.IELTS).getCriteria()).hasSize(4);
        assertThat(SpeakingRubricPolicy.of(ExamCode.VSTEP).getCriteria()).hasSize(5);
    }
}
