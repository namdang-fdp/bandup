package com.bandup.modules.analytics.policy;

import com.bandup.modules.analytics.dto.response.ProgressResponse.Point;
import com.bandup.modules.analytics.dto.response.ProgressResponse.Readiness;
import com.bandup.modules.analytics.dto.response.ProgressResponse.Weak;
import com.bandup.modules.analytics.enumType.ExamCode;
import com.bandup.modules.analytics.enumType.ReadinessStatus;
import com.bandup.modules.analytics.enumType.WeakStatus;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** When there is enough to call a part weak or a skill ready, and what is missing until then. */
public final class ProgressPolicy {
    /** Attempts that count for a weak part and for the share of sure answers. */
    public static final int RECENT = 5;

    static final int WEAK_QUESTIONS = 16;
    static final int WEAK_ATTEMPTS = 2;
    static final BigDecimal WEAK_BELOW = new BigDecimal("0.8");
    static final int READY_TESTS = 3;
    static final BigDecimal READY_SURE = new BigDecimal("0.8");

    private static final BigDecimal STEP = new BigDecimal("0.5");

    /** Where the levels start in VstepScoringPolicy. */
    private static final Map<String, BigDecimal> VSTEP =
            Map.of(
                    "B1", new BigDecimal("4.0"),
                    "B2", new BigDecimal("6.0"),
                    "C1", new BigDecimal("8.5"));

    private ProgressPolicy() {}

    /** Marks of one part over the attempts that count. */
    public record PartMarks(String partCode, int attempts, int right, int total) {
        BigDecimal ratio() {
            return ProgressPolicy.ratio(right, total);
        }

        int moreQuestions() {
            return Math.max(0, WEAK_QUESTIONS - total);
        }

        int moreAttempts() {
            return Math.max(0, WEAK_ATTEMPTS - attempts);
        }

        boolean enough() {
            return moreQuestions() == 0 && moreAttempts() == 0;
        }
    }

    public static BigDecimal ratio(long some, long all) {
        return BigDecimal.valueOf(some).divide(BigDecimal.valueOf(all), 4, RoundingMode.HALF_UP);
    }

    /** Null for something that is no goal of this exam. */
    public static BigDecimal score(ExamCode exam, String target) {
        if (exam == ExamCode.VSTEP) return VSTEP.get(target);
        return target.matches("[1-8]\\.[05]|9\\.0") ? new BigDecimal(target) : null;
    }

    /** Whether the exam gives this score for one skill. */
    public static boolean allows(ExamCode exam, BigDecimal score) {
        var lowest = exam == ExamCode.VSTEP ? BigDecimal.ZERO : BigDecimal.ONE;
        var highest = exam == ExamCode.VSTEP ? BigDecimal.TEN : BigDecimal.valueOf(9);
        return score.compareTo(lowest) >= 0
                && score.compareTo(highest) <= 0
                && score.remainder(STEP).signum() == 0;
    }

    /** IELTS results are valid for two years; an older score says little about today. */
    public static boolean recent(LocalDate takenOn, LocalDate today) {
        return !takenOn.isAfter(today) && !takenOn.isBefore(today.minusYears(2));
    }

    public static Weak weak(Collection<PartMarks> parts) {
        var lowest =
                parts.stream()
                        .filter(PartMarks::enough)
                        .min(
                                Comparator.comparing(PartMarks::ratio)
                                        .thenComparing(PartMarks::partCode));
        if (lowest.isPresent() && lowest.get().ratio().compareTo(WEAK_BELOW) < 0)
            return weak(WeakStatus.FOUND, lowest.get());
        // Nothing is weak only once every part they took is known.
        return parts.stream()
                .filter(part -> !part.enough())
                .min(
                        Comparator.comparing(PartMarks::moreQuestions)
                                .thenComparing(PartMarks::moreAttempts)
                                .thenComparing(PartMarks::partCode))
                .map(part -> weak(WeakStatus.MISSING, part))
                .orElseGet(() -> weak(WeakStatus.NONE, lowest.orElseThrow()));
    }

    private static Weak weak(WeakStatus status, PartMarks part) {
        return new Weak(
                status,
                part.partCode(),
                part.right(),
                part.total(),
                part.moreQuestions(),
                part.moreAttempts());
    }

    /**
     * @param tests whole-skill attempts at tests that were new to the learner, oldest first
     * @param judged whether being sure is known for this skill at all
     */
    public static Readiness readiness(List<Point> tests, BigDecimal score, boolean judged) {
        int streak = 0;
        for (var test : tests.reversed()) {
            if (streak == READY_TESTS || test.score().compareTo(score) < 0) break;
            streak++;
        }
        if (streak < READY_TESTS)
            return new Readiness(ReadinessStatus.NEED_TESTS, score, READY_TESTS - streak, null);
        if (!judged) return new Readiness(ReadinessStatus.READY, score, 0, null);
        var ratios =
                tests.reversed().stream()
                        .limit(READY_TESTS)
                        .map(Point::sureRatio)
                        .filter(Objects::nonNull)
                        .toList();
        if (ratios.size() < READY_TESTS)
            return new Readiness(ReadinessStatus.SURE_UNKNOWN, score, 0, null);
        var sure =
                ratios.stream()
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                        .divide(BigDecimal.valueOf(READY_TESTS), 4, RoundingMode.HALF_UP);
        return new Readiness(
                sure.compareTo(READY_SURE) < 0 ? ReadinessStatus.NEED_SURE : ReadinessStatus.READY,
                score,
                0,
                sure);
    }
}
