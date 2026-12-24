package com.bandup.modules.practice.scoring.policy;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.enumType.ScoreScale;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;

/**
 * VSTEP 3-5. ULIS publishes the levels, but not how points become a score out of ten. The share of
 * correct answers is our estimate (ADR-004).
 */
@Component
public class VstepScoringPolicy extends ScoringPolicy {
    private static final BigDecimal B1 = new BigDecimal("4.0");
    private static final BigDecimal B2 = new BigDecimal("6.0");
    private static final BigDecimal C1 = new BigDecimal("8.5");

    VstepScoringPolicy() {
        super(
                ExamCode.VSTEP,
                "VSTEP_V1",
                ScoreScale.VSTEP_10,
                "VSTEP_WRITING_V1",
                BigDecimal.TEN,
                new BigDecimal("0.5"));
    }

    @Override
    public BigDecimal scaled(Skill skill, BigDecimal raw, BigDecimal max) {
        return halves(raw.multiply(BigDecimal.TEN), max);
    }

    @Override
    public String level(BigDecimal overall) {
        if (overall.compareTo(C1) >= 0) return "C1";
        if (overall.compareTo(B2) >= 0) return "B2";
        return overall.compareTo(B1) >= 0 ? "B1" : null;
    }
}
