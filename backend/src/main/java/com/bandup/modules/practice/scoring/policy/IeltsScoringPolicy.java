package com.bandup.modules.practice.scoring.policy;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.enumType.ScoreScale;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;
import java.util.NavigableMap;
import java.util.TreeMap;

/**
 * IELTS Academic. ielts.org publishes the average marks for bands 5 to 8 only and says they vary by
 * test; the other marks are estimates (ADR-004).
 */
@Component
public class IeltsScoringPolicy extends ScoringPolicy {
    private static final BigDecimal QUESTIONS = BigDecimal.valueOf(40);
    private static final String[] BANDS = {
        "9.0", "8.5", "8.0", "7.5", "7.0", "6.5", "6.0", "5.5", "5.0", "4.5", "4.0", "3.5", "3.0",
        "2.5", "2.0", "1.0"
    };

    /** The band each number of correct answers starts. */
    private static final Map<Skill, NavigableMap<Integer, BigDecimal>> TABLES =
            Map.of(
                    Skill.LISTENING,
                    table(39, 37, 35, 32, 30, 26, 23, 18, 16, 13, 10, 7, 5, 3, 1, 0),
                    Skill.READING,
                    table(39, 37, 35, 33, 30, 27, 23, 19, 15, 13, 10, 8, 6, 4, 1, 0));

    IeltsScoringPolicy() {
        super(
                ExamCode.IELTS,
                "IELTS_V1",
                ScoreScale.IELTS_BAND_9,
                "IELTS_WRITING_V1",
                BigDecimal.valueOf(9),
                BigDecimal.ONE);
    }

    @Override
    public BigDecimal scaled(Skill skill, BigDecimal raw, BigDecimal max) {
        // The tables only fit a paper of 40 questions, which publishing demands.
        if (max.compareTo(QUESTIONS) != 0) return null;
        int correct = raw.setScale(0, RoundingMode.DOWN).intValueExact();
        return TABLES.get(skill).floorEntry(correct).getValue();
    }

    @Override
    public String level(BigDecimal overall) {
        return null;
    }

    private static NavigableMap<Integer, BigDecimal> table(int... from) {
        var table = new TreeMap<Integer, BigDecimal>();
        for (int i = 0; i < BANDS.length; i++) table.put(from[i], new BigDecimal(BANDS[i]));
        return table;
    }
}
