package com.bandup.modules.analytics.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.analytics.dto.response.ProgressResponse.Point;
import com.bandup.modules.analytics.enumType.ExamCode;
import com.bandup.modules.analytics.enumType.ReadinessStatus;
import com.bandup.modules.analytics.enumType.WeakStatus;
import com.bandup.modules.analytics.policy.ProgressPolicy.PartMarks;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

class ProgressPolicyTest {
    private static final BigDecimal GOAL = new BigDecimal("6.0");

    /** "score ratio" each; a dash is unknown. */
    private static List<Point> points(String... tests) {
        List<Point> points = new ArrayList<>();
        for (String test : tests) {
            String[] both = test.split(" ");
            points.add(
                    new Point(
                            UUID.randomUUID(),
                            Instant.EPOCH,
                            new BigDecimal(both[0]),
                            both[1].equals("-") ? null : new BigDecimal(both[1])));
        }
        return points;
    }

    @Test
    void aPartIsWeakFromSixteenQuestionsInTwoAttempts() {
        var fifteen = ProgressPolicy.weak(List.of(new PartMarks("P1", 2, 0, 15)));
        assertThat(fifteen.status()).isEqualTo(WeakStatus.MISSING);
        assertThat(fifteen.moreQuestions()).isEqualTo(1);
        var one = ProgressPolicy.weak(List.of(new PartMarks("P1", 1, 0, 20)));
        assertThat(one.status()).isEqualTo(WeakStatus.MISSING);
        assertThat(one.moreAttempts()).isEqualTo(1);
        assertThat(ProgressPolicy.weak(List.of(new PartMarks("P1", 2, 0, 16))).status())
                .isEqualTo(WeakStatus.FOUND);
    }

    @Test
    void theLowestPartBelowEightyPercentIsWeak() {
        var weak =
                ProgressPolicy.weak(
                        List.of(
                                new PartMarks("P1", 2, 15, 20),
                                new PartMarks("P2", 2, 9, 24),
                                new PartMarks("P3", 1, 0, 15)));
        assertThat(weak.partCode()).isEqualTo("P2");
        assertThat(weak.right()).isEqualTo(9);
        assertThat(ProgressPolicy.weak(List.of(new PartMarks("P1", 2, 16, 20))).status())
                .isEqualTo(WeakStatus.NONE);
        // A strong part says nothing about the one that is not known yet.
        var unknown =
                ProgressPolicy.weak(
                        List.of(new PartMarks("P1", 2, 20, 20), new PartMarks("P2", 1, 0, 12)));
        assertThat(unknown.status()).isEqualTo(WeakStatus.MISSING);
        assertThat(unknown.partCode()).isEqualTo("P2");
    }

    @Test
    void readyAfterThreeTestsInARow() {
        var two = ProgressPolicy.readiness(points("5.5 0.9", "6.0 0.9", "7.0 0.9"), GOAL, true);
        assertThat(two.status()).isEqualTo(ReadinessStatus.NEED_TESTS);
        assertThat(two.moreTests()).isEqualTo(1);
        var fell = ProgressPolicy.readiness(points("7 0.9", "7 0.9", "5.5 0.9"), GOAL, true);
        assertThat(fell.moreTests()).isEqualTo(3);
        assertThat(ProgressPolicy.readiness(List.of(), GOAL, true).moreTests()).isEqualTo(3);
        var ready = ProgressPolicy.readiness(points("1 0", "6 0.8", "6 0.8", "6 0.8"), GOAL, true);
        assertThat(ready.status()).isEqualTo(ReadinessStatus.READY);
        assertThat(ready.sureRatio()).isEqualByComparingTo("0.8");
    }

    @Test
    void readinessAlsoNeedsSureAnswersWhereTheyAreKnown() {
        assertThat(
                        ProgressPolicy.readiness(points("6 0.8", "6 0.8", "6 0.79"), GOAL, true)
                                .status())
                .isEqualTo(ReadinessStatus.NEED_SURE);
        assertThat(ProgressPolicy.readiness(points("6 0.8", "6 -", "6 0.8"), GOAL, true).status())
                .isEqualTo(ReadinessStatus.SURE_UNKNOWN);
        assertThat(ProgressPolicy.readiness(points("6 -", "6 -", "6 -"), GOAL, false).status())
                .isEqualTo(ReadinessStatus.READY);
    }

    @Test
    void knowsTheGoalsOfEachExam() {
        assertThat(ProgressPolicy.score(ExamCode.VSTEP, "C1")).isEqualByComparingTo("8.5");
        assertThat(ProgressPolicy.score(ExamCode.VSTEP, "6.5")).isNull();
        assertThat(ProgressPolicy.score(ExamCode.IELTS, "6.5")).isEqualByComparingTo("6.5");
        assertThat(ProgressPolicy.score(ExamCode.IELTS, "9.5")).isNull();
        assertThat(ProgressPolicy.score(ExamCode.IELTS, "B2")).isNull();
    }
}
