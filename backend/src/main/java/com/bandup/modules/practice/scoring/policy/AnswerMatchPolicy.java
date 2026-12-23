package com.bandup.modules.practice.scoring.policy;

import com.bandup.modules.practice.policy.TextPolicy;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashSet;
import java.util.List;

/** Points for one answer to a listening or reading question. */
public final class AnswerMatchPolicy {
    private AnswerMatchPolicy() {}

    /**
     * @param shape ONE, MANY, TEXT or OPEN, see {@code TestKey.Question}
     * @return null for OPEN, which is not graded by comparing
     */
    public static BigDecimal points(
            String shape, List<String> key, BigDecimal max, List<String> choices, String text) {
        return switch (shape) {
            case "ONE" -> all(choices.size() == 1 && key.contains(choices.getFirst()), max);
            // A word bank makes the learner pick instead of type.
            case "TEXT" -> all(matches(key, choices.size() == 1 ? choices.getFirst() : text), max);
            case "MANY" -> many(key, max, choices);
            case "OPEN" -> null;
            default -> throw new IllegalArgumentException("Unknown question shape " + shape);
        };
    }

    private static BigDecimal all(boolean correct, BigDecimal max) {
        return correct ? max : BigDecimal.ZERO;
    }

    private static boolean matches(List<String> key, String text) {
        String given = TextPolicy.normalize(text);
        return !given.isEmpty() && key.stream().map(TextPolicy::normalize).anyMatch(given::equals);
    }

    /** Each right option earns its share, but picking more than allowed earns nothing. */
    private static BigDecimal many(List<String> key, BigDecimal max, List<String> choices) {
        var picked = new HashSet<>(choices);
        if (picked.size() > key.size()) return BigDecimal.ZERO;
        picked.retainAll(key);
        return max.multiply(BigDecimal.valueOf(picked.size()))
                .divide(BigDecimal.valueOf(key.size()), 2, RoundingMode.HALF_UP);
    }
}
