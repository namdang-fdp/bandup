package com.bandup.modules.practice.speaking.policy;

import static com.bandup.modules.practice.speaking.enumType.SpeakingCriterion.CONTENT;
import static com.bandup.modules.practice.speaking.enumType.SpeakingCriterion.FLUENCY;
import static com.bandup.modules.practice.speaking.enumType.SpeakingCriterion.GRAMMAR;
import static com.bandup.modules.practice.speaking.enumType.SpeakingCriterion.PRONUNCIATION;
import static com.bandup.modules.practice.speaking.enumType.SpeakingCriterion.VOCABULARY;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.speaking.enumType.SpeakingCriterion;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collection;
import java.util.List;

/**
 * How the two exams score speaking. The owner approved the criteria on 26 December 2026; the levels
 * and the table for the pronunciation are ours (see the rubric of BAND-76). The code is stored with
 * every grading: to change anything here, add a V2 and leave this one alone.
 */
@Getter
@RequiredArgsConstructor(access = AccessLevel.PRIVATE)
public enum SpeakingRubricPolicy {
    VSTEP(
            "VSTEP_SPEAKING_V1",
            BigDecimal.TEN,
            new BigDecimal("0.5"),
            List.of(GRAMMAR, VOCABULARY, PRONUNCIATION, FLUENCY, CONTENT),
            new double[] {0, 2, 4, 6, 8.5, 9.5, 10}),
    IELTS(
            "IELTS_SPEAKING_V1",
            BigDecimal.valueOf(9),
            BigDecimal.ONE,
            List.of(FLUENCY, VOCABULARY, GRAMMAR, PRONUNCIATION),
            new double[] {0, 3, 5, 6, 7, 8, 9});

    /** The accuracy of the recognizer that the scores above belong to. */
    private static final double[] ACCURACY = {0, 50, 65, 80, 90, 95, 99};

    private final String code;
    private final BigDecimal max;
    private final BigDecimal step;

    /** In the order learners see them. */
    private final List<SpeakingCriterion> criteria;

    private final double[] pronunciation;

    public static SpeakingRubricPolicy of(ExamCode exam) {
        return exam == ExamCode.VSTEP ? VSTEP : IELTS;
    }

    public boolean allows(BigDecimal score) {
        return score != null
                && score.signum() >= 0
                && score.compareTo(max) <= 0
                && score.remainder(step).signum() == 0;
    }

    /** From the mean accuracy of all words, 0 to 100, to the nearest step. */
    public BigDecimal pronunciation(double accuracy) {
        double score = pronunciation[pronunciation.length - 1];
        for (int i = 1; i < ACCURACY.length; i++)
            if (accuracy < ACCURACY[i]) {
                double share = (accuracy - ACCURACY[i - 1]) / (ACCURACY[i] - ACCURACY[i - 1]);
                score = pronunciation[i - 1] + share * (pronunciation[i] - pronunciation[i - 1]);
                break;
            }
        return BigDecimal.valueOf(Math.max(0, score))
                .divide(step, 0, RoundingMode.HALF_UP)
                .multiply(step);
    }

    /** The mean of all criteria to the nearest half; a quarter goes up. */
    public BigDecimal overall(Collection<BigDecimal> scores) {
        return scores.stream()
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .multiply(BigDecimal.TWO)
                .divide(BigDecimal.valueOf(scores.size()), 0, RoundingMode.HALF_UP)
                .divide(BigDecimal.TWO, 1, RoundingMode.UNNECESSARY);
    }
}
