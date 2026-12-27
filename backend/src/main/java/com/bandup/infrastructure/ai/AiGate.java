package com.bandup.infrastructure.ai;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;

import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Ask before accepting new AI work. Work that was accepted goes on after the monthly limit, so the
 * bill can end a little above it: by what is queued, and by what starts within one reading.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AiGate {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Duration FRESH = Duration.ofMinutes(1);

    private static final BigDecimal UNKNOWN = BigDecimal.valueOf(Long.MAX_VALUE);

    AiServiceAdapter ai;
    AiLimit limit;

    /** What the month had cost at that moment. */
    private record Reading(Instant month, Instant at, BigDecimal usd) {}

    @NonFinal volatile Reading last;
    AtomicBoolean reading = new AtomicBoolean();

    public boolean accepting() {
        if (!ai.configured()) return false;
        var most = limit.monthlyUsd();
        return most.isEmpty() || spent(Instant.now()).compareTo(most.get()) < 0;
    }

    /** Midnight on the first of this month in Vietnam. */
    public static Instant startOfMonth(Instant now) {
        return LocalDate.ofInstant(now, ZONE).withDayOfMonth(1).atStartOfDay(ZONE).toInstant();
    }

    /**
     * Callers may hold a database connection, so only the first one of a month waits for the
     * ledger. Later a stale sum is good enough while a new one is on its way.
     */
    private BigDecimal spent(Instant now) {
        var month = startOfMonth(now);
        var known = last;
        if (known == null || !known.month().equals(month)) return first(month, now);
        if (known.at().plus(FRESH).isBefore(now) && reading.compareAndSet(false, true))
            Thread.startVirtualThread(() -> {
                try {
                    read(month, now, known.usd());
                } finally {
                    reading.set(false);
                }
            });
        return known.usd();
    }

    private synchronized BigDecimal first(Instant month, Instant now) {
        // Never open without knowing: with a limit, an unknown sum counts as too much.
        if (last == null || !last.month().equals(month)) read(month, now, UNKNOWN);
        return last.usd();
    }

    private void read(Instant month, Instant now, BigDecimal otherwise) {
        BigDecimal usd;
        try {
            usd =
                    ai.costs(month, now).stream()
                            .map(AiServiceAdapter.Cost::usd)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
        } catch (AiUnavailableException e) {
            log.warn("The costs of this month cannot be read: {}", e.getMessage());
            usd = otherwise;
        }
        last = new Reading(month, now, usd);
    }
}
