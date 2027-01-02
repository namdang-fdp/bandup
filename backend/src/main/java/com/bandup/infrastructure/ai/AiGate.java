package com.bandup.infrastructure.ai;

import lombok.AccessLevel;
import lombok.experimental.FieldDefaults;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Set;

/**
 * Ask before accepting new AI work. Work that was accepted goes on after the monthly limit, so the
 * bill can end a little above it: by what is queued, and by what starts within one reading.
 */
@Component
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiGate {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /**
     * Preparing published content is paid by the owner once, not by learners. It may not use up
     * what is theirs. The ledger and the budget alert still count it.
     */
    private static final Set<String> CONTENT =
            Set.of("clip-preparation", "clip-translation", "word-sound");

    /** Never open without knowing: with a limit, an unknown sum counts as too much. */
    private static final BigDecimal UNKNOWN = BigDecimal.valueOf(Long.MAX_VALUE);

    AiServiceAdapter ai;
    AiLimit limit;
    MonthlyReading<BigDecimal> spent;

    public AiGate(AiServiceAdapter ai, AiLimit limit) {
        this.ai = ai;
        this.limit = limit;
        spent =
                new MonthlyReading<>(
                        now ->
                                ai.costs(startOfMonth(now), now).stream()
                                        .filter(cost -> !CONTENT.contains(cost.feature()))
                                        .map(AiServiceAdapter.Cost::usd)
                                        .reduce(BigDecimal.ZERO, BigDecimal::add),
                        UNKNOWN);
    }

    public boolean accepting() {
        if (!ai.configured()) return false;
        var most = limit.monthlyUsd();
        return most.isEmpty() || spent.get(Instant.now()).compareTo(most.get()) < 0;
    }

    /** Midnight on the first of this month in Vietnam. */
    public static Instant startOfMonth(Instant now) {
        return LocalDate.ofInstant(now, ZONE).withDayOfMonth(1).atStartOfDay(ZONE).toInstant();
    }
}
