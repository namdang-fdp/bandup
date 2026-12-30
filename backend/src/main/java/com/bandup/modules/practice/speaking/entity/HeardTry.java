package com.bandup.modules.practice.speaking.entity;

import java.math.BigDecimal;
import java.util.List;

/**
 * What the AI service returns for one try. Contract: ai-service/tests/contract/speaking-tries.json.
 *
 * @param comparison null after silence
 */
public record HeardTry(
        int promptVersion, BigDecimal seconds, List<SpokenPhrase> phrases, Comparison comparison) {
    public record Comparison(String improved, String missing) {}
}
