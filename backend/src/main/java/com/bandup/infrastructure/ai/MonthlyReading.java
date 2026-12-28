package com.bandup.infrastructure.ai;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.experimental.NonFinal;
import lombok.extern.slf4j.Slf4j;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.Function;

/** Something the ledger knows about this month, kept for a minute. */
@Slf4j
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
class MonthlyReading<T> {
    private static final Duration FRESH = Duration.ofMinutes(1);

    /** Asks the ledger about the month until the given moment. */
    Function<Instant, T> ledger;

    /** Stands for a month of which nothing could be read yet. */
    T unknown;

    private record Reading<T>(Instant month, Instant at, T value) {}

    @NonFinal volatile Reading<T> last;
    AtomicBoolean reading = new AtomicBoolean();

    /**
     * Callers may hold a database connection, so only the first one of a month waits for the
     * ledger. Later a stale value is good enough while a new one is on its way.
     */
    T get(Instant now) {
        var month = AiGate.startOfMonth(now);
        var known = last;
        if (known == null || !known.month().equals(month)) return first(month, now);
        if (known.at().plus(FRESH).isBefore(now) && reading.compareAndSet(false, true))
            Thread.startVirtualThread(() -> {
                try {
                    read(month, now, known.value());
                } finally {
                    reading.set(false);
                }
            });
        return known.value();
    }

    private synchronized T first(Instant month, Instant now) {
        if (last == null || !last.month().equals(month)) read(month, now, unknown);
        return last.value();
    }

    private void read(Instant month, Instant now, T otherwise) {
        T value;
        try {
            value = ledger.apply(now);
        } catch (AiUnavailableException e) {
            log.warn("The ledger of this month cannot be read: {}", e.getMessage());
            value = otherwise;
        }
        last = new Reading<>(month, now, value);
    }
}
