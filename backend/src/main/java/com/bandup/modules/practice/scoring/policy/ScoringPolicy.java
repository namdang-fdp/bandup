package com.bandup.modules.practice.scoring.policy;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.enumType.ScoreScale;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * How one exam turns points into its own scale. The code is stored with every score: to change a
 * formula add a policy with a new code, so old scores keep their meaning.
 */
@Getter
@RequiredArgsConstructor(access = AccessLevel.PROTECTED)
public abstract class ScoringPolicy {
    private static final BigDecimal TWO = BigDecimal.TWO;

    private final ExamCode examCode;
    private final String code;
    private final ScoreScale scale;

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
