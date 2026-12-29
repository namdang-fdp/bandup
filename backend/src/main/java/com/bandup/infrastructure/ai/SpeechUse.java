package com.bandup.infrastructure.ai;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.function.Predicate;

/**
 * What this Vietnamese month took of the two keys.
 *
 * @param freeSeconds of sound. In the ledger they cost nothing
 * @param paidUsd calls that nobody could confirm count with their highest price
 */
public record SpeechUse(long freeSeconds, BigDecimal paidUsd) {
    private static final String FREE = "azure-speech";
    private static final String PAID = "azure-speech-s0";
    private static final String UNIT = "SECOND";

    private static final BigDecimal HOUR = BigDecimal.valueOf(3600);

    public static SpeechUse of(AiServiceAdapter ai, Instant now) {
        var rows = ai.usage(AiGate.startOfMonth(now), now, null);
        return new SpeechUse(
                rows.stream()
                        .filter(by(FREE).and(row -> row.unit().equals(UNIT)))
                        .mapToLong(AiServiceAdapter.Usage::inputQuantity)
                        .sum(),
                rows.stream()
                        .filter(by(PAID))
                        .map(AiServiceAdapter.Usage::cost)
                        .reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    private static Predicate<AiServiceAdapter.Usage> by(String provider) {
        return row -> row.provider().equals(provider);
    }

    boolean freeUnder(BigDecimal hours) {
        return BigDecimal.valueOf(freeSeconds).compareTo(hours.multiply(HOUR)) < 0;
    }
}
