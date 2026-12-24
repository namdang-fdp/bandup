package com.bandup.modules.practice.scoring.policy;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.enumType.ScoreScale;
import com.bandup.modules.practice.scoring.enumType.WritingCriterion;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

/**
 * How one exam turns points into its own scale. The code is stored with every score: to change a
 * formula add a policy with a new code, so old scores keep their meaning.
 */
@Getter
@RequiredArgsConstructor(access = AccessLevel.PROTECTED)
public abstract class ScoringPolicy {
    private static final BigDecimal TWO = BigDecimal.TWO;
    private static final BigDecimal CRITERIA = BigDecimal.valueOf(WritingCriterion.values().length);

    private final ExamCode examCode;
    private final String code;
    private final ScoreScale scale;

    /** Stored with every AI grading, like the code above. */
    private final String writingRubric;

    private final BigDecimal writingMax;
    private final BigDecimal writingStep;

    public static ScoringPolicy of(List<ScoringPolicy> policies, ExamCode examCode) {
        return policies.stream()
                .filter(policy -> policy.examCode == examCode)
                .findFirst()
                .orElseThrow();
    }

    /** Listening or reading with every part answered. Null when the exam has no such scale. */
    public abstract BigDecimal scaled(Skill skill, BigDecimal raw, BigDecimal max);

    /** The level the overall score reaches, or null. Single skills have no level. */
    public abstract String level(BigDecimal overall);

    /** Whether the exam has this score for one writing criterion. */
    public boolean allowsWriting(BigDecimal score) {
        return score != null
                && score.signum() >= 0
                && score.compareTo(writingMax) <= 0
                && score.remainder(writingStep).signum() == 0;
    }

    /**
     * The mean of the criteria, where Task 2 counts twice as much as Task 1.
     *
     * @param parts the criteria by part code; none for a blank essay, which earns zero
     */
    public BigDecimal writing(Map<String, List<BigDecimal>> parts) {
        return points(parts).divide(weight(parts), 2, RoundingMode.HALF_UP);
    }

    /** The same on the scale of the exam. Rounded from the criteria, not from the mean above. */
    public BigDecimal scaledWriting(Map<String, List<BigDecimal>> parts) {
        return halves(points(parts), weight(parts));
    }

    private static BigDecimal points(Map<String, List<BigDecimal>> parts) {
        return parts.entrySet().stream()
                .map(part ->
                        part.getValue().stream()
                                .reduce(BigDecimal.ZERO, BigDecimal::add)
                                .multiply(weight(part.getKey())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private static BigDecimal weight(Map<String, List<BigDecimal>> parts) {
        return parts.keySet().stream()
                .map(ScoringPolicy::weight)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .multiply(CRITERIA);
    }

    private static BigDecimal weight(String partCode) {
        return partCode.equals("WRITING_TASK_2") ? TWO : BigDecimal.ONE;
    }

    /** The mean of the four skills, to the nearest half. */
    public BigDecimal overall(List<BigDecimal> skills) {
        return halves(
                skills.stream().reduce(BigDecimal.ZERO, BigDecimal::add),
                BigDecimal.valueOf(skills.size()));
    }

    /** The quotient to the nearest half; a quarter goes up. It is rounded once, never twice. */
    protected static BigDecimal halves(BigDecimal dividend, BigDecimal divisor) {
        return dividend.multiply(TWO)
                .divide(divisor, 0, RoundingMode.HALF_UP)
                .divide(TWO, 1, RoundingMode.UNNECESSARY);
    }
}
