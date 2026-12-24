package com.bandup.modules.practice.scoring.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.enumType.Skill;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

class ScoringPolicyTest {
    private static List<BigDecimal> criteria(String scores) {
        return Arrays.stream(scores.split(" ")).map(BigDecimal::new).toList();
    }

    /** Task 1, task 2, then the mean and the score on the scale. */
    @ParameterizedTest
    @CsvSource({
        "VSTEP, 6 6 6 6, 6 6 6 6, 6.00, 6.0",
        // (5.5 + 2 x 6.5) / 3 = 6.166...
        "VSTEP, 5.5 5.5 5.5 5.5, 6.5 6.5 6.5 6.5, 6.17, 6.0",
        // Exactly 6.25: a quarter goes up.
        "VSTEP, 6 6 6 6, 6 6 6.5 7, 6.25, 6.5",
        // 6.2499 would show as 6.25, but it is below the quarter.
        "VSTEP, 6 6 6 6.5, 6 6 6.5 6.5, 6.21, 6.0",
        "VSTEP, 10 10 10 10, 10 10 10 10, 10.00, 10.0",
        "IELTS, 5 5 5 5, 6 6 7 7, 6.00, 6.0",
        "IELTS, 7 7 7 7, 6 6 6 6, 6.33, 6.5",
        "IELTS, 0 0 0 0, 9 9 9 9, 6.00, 6.0",
    })
    void taskTwoCountsTwice(String exam, String one, String two, String mean, String scaled) {
        var policy = exam.equals("IELTS") ? ielts : vstep;
        var parts = Map.of("WRITING_TASK_1", criteria(one), "WRITING_TASK_2", criteria(two));
        assertThat(policy.writing(parts)).isEqualByComparingTo(mean);
        assertThat(policy.scaledWriting(parts)).isEqualByComparingTo(scaled);
    }

    @Test
    void aBlankEssayEarnsZeroAndOneEssayItsOwnMean() {
        var one = Map.of("WRITING_TASK_2", criteria("6 6.5 7 7"));
        assertThat(vstep.writing(one)).isEqualByComparingTo("6.63");
        var half = Map.of("WRITING_TASK_1", criteria("6 6 6 6"), "WRITING_TASK_2", criteria("0"));
        assertThat(vstep.writing(half)).isEqualByComparingTo("2.00");
        assertThat(vstep.writing(Map.of("WRITING_TASK_1", List.of()))).isEqualByComparingTo("0");
    }

    @Test
    void criteriaFollowTheScaleOfTheExam() {
        for (String good : new String[] {"0", "0.5", "7.50", "10"})
            assertThat(vstep.allowsWriting(new BigDecimal(good))).as(good).isTrue();
        for (String bad : new String[] {"-0.5", "0.25", "10.5"})
            assertThat(vstep.allowsWriting(new BigDecimal(bad))).as(bad).isFalse();
        assertThat(ielts.allowsWriting(new BigDecimal("9.0"))).isTrue();
        assertThat(ielts.allowsWriting(new BigDecimal("6.5"))).isFalse();
        assertThat(ielts.allowsWriting(BigDecimal.TEN)).isFalse();
        assertThat(ielts.allowsWriting(null)).isFalse();
    }

    private final ScoringPolicy ielts = new IeltsScoringPolicy();
    private final ScoringPolicy vstep = new VstepScoringPolicy();

    private static BigDecimal scaled(ScoringPolicy policy, Skill skill, int raw, int max) {
        return policy.scaled(skill, BigDecimal.valueOf(raw), BigDecimal.valueOf(max));
    }

    /** Copied from IeltsAnswerServiceImpl.calculateBandScore in backend-legacy. */
    private static double oldBand(int score) {
        if (score >= 39) return 9.0;
        else if (score >= 37) return 8.5;
        else if (score >= 35) return 8.0;
        else if (score >= 32) return 7.5;
        else if (score >= 30) return 7.0;
        else if (score >= 26) return 6.5;
        else if (score >= 23) return 6.0;
        else if (score >= 18) return 5.5;
        else if (score >= 16) return 5.0;
        else if (score >= 13) return 4.5;
        else if (score >= 10) return 4.0;
        else if (score >= 7) return 3.5;
        else if (score >= 5) return 3.0;
        else if (score >= 3) return 2.5;
        else if (score >= 1) return 2.0;
        else return 1.0;
    }

    @Test
    void ieltsListeningKeepsTheOldTable() {
        for (int raw = 0; raw <= 40; raw++)
            assertThat(scaled(ielts, Skill.LISTENING, raw, 40))
                    .as("%d correct", raw)
                    .isEqualByComparingTo(BigDecimal.valueOf(oldBand(raw)));
    }

    /** ielts.org, "IELTS scoring in detail", read on 2026-12-23. */
    @ParameterizedTest
    @CsvSource({
        "LISTENING,16,5", "LISTENING,23,6", "LISTENING,30,7", "LISTENING,35,8",
        "READING,15,5", "READING,23,6", "READING,30,7", "READING,35,8"
    })
    void ieltsMeetsThePublishedMarks(Skill skill, int raw, String band) {
        assertThat(scaled(ielts, skill, raw, 40)).isEqualByComparingTo(band);
    }

    /** The lowest mark of each band, and the band just below it. */
    @ParameterizedTest
    @CsvSource({
        "39,9,8.5",
        "37,8.5,8",
        "35,8,7.5",
        "33,7.5,7",
        "30,7,6.5",
        "27,6.5,6",
        "23,6,5.5",
        "19,5.5,5",
        "15,5,4.5",
        "13,4.5,4",
        "10,4,3.5",
        "8,3.5,3",
        "6,3,2.5",
        "4,2.5,2",
        "1,2,1"
    })
    void ieltsReadingHasItsOwnTable(int from, String band, String below) {
        assertThat(scaled(ielts, Skill.READING, from, 40)).isEqualByComparingTo(band);
        assertThat(scaled(ielts, Skill.READING, from - 1, 40)).isEqualByComparingTo(below);
    }

    @Test
    void ieltsNeedsFortyQuestions() {
        assertThat(scaled(ielts, Skill.READING, 12, 13)).isNull();
        assertThat(ielts.level(new BigDecimal("9.0"))).isNull();
    }

    @ParameterizedTest
    @CsvSource({"19,35,5.5", "21,35,6.0", "17,40,4.5", "28,40,7.0", "0,35,0", "40,40,10"})
    void vstepRoundsToHalves(int raw, int max, String score) {
        assertThat(scaled(vstep, Skill.READING, raw, max)).isEqualByComparingTo(score);
    }

    @Test
    void vstepNeverDropsForOneMoreAnswer() {
        for (int max : new int[] {35, 40}) {
            var last = BigDecimal.ZERO;
            for (int raw = 0; raw <= max; raw++) {
                var score = scaled(vstep, Skill.LISTENING, raw, max);
                assertThat(score).isBetween(last, BigDecimal.TEN);
                assertThat(score.remainder(new BigDecimal("0.5"))).isZero();
                last = score;
            }
        }
    }

    /** Means of 3.75, 5.75 and 8.25 round up into the next level; a little less does not. */
    @ParameterizedTest
    @CsvSource(
            delimiter = ';',
            value = {
                "4,4,3.5,3.5; 4.0; B1",
                "6,6,5.5,5.5; 6.0; B2",
                "8.5,8.5,8,8; 8.5; C1",
                "3.74; 3.5;",
                "5.74; 5.5; B1",
                "8.24; 8.0; B2",
                "10,10,10,10; 10; C1"
            })
    void vstepLevelComesFromTheMean(String skills, String overall, String level) {
        var mean = vstep.overall(Arrays.stream(skills.split(",")).map(BigDecimal::new).toList());
        assertThat(mean).isEqualByComparingTo(overall);
        assertThat(vstep.level(mean)).isEqualTo(level);
    }
}
