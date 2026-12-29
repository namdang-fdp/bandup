package com.bandup.infrastructure.ai;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;

class MonthlyReadingTest {
    private static final Instant NOON = Instant.parse("2026-12-28T05:00:00Z");

    @Test
    void oneReadingServesAMinute() {
        var asked = new AtomicInteger();
        var reading = new MonthlyReading<>(now -> asked.incrementAndGet(), -1);
        assertThat(reading.get(NOON)).isOne();
        assertThat(reading.get(NOON.plusSeconds(59))).isOne();
        assertThat(asked).hasValue(1);
    }

    @Test
    void aFailedReadingKeepsWhatWasKnown() throws Exception {
        var failed = new CountDownLatch(1);
        Function<Instant, Integer> ledger =
                now -> {
                    if (now.equals(NOON)) return 7;
                    failed.countDown();
                    throw new AiUnavailableException("DOWN");
                };
        var reading = new MonthlyReading<>(ledger, -1);
        assertThat(reading.get(NOON)).isEqualTo(7);
        var later = NOON.plus(Duration.ofMinutes(2));
        assertThat(reading.get(later)).isEqualTo(7);
        assertThat(failed.await(5, TimeUnit.SECONDS)).isTrue();
        assertThat(reading.get(later)).isEqualTo(7);
    }

    @Test
    void anotherMonthBeginsWithoutTheLastOne() {
        var january = Instant.parse("2026-12-31T17:00:00Z");
        Function<Instant, Integer> ledger =
                now -> {
                    if (now.equals(january)) throw new AiUnavailableException("DOWN");
                    return 7;
                };
        var reading = new MonthlyReading<>(ledger, -1);
        assertThat(reading.get(january.minusSeconds(1))).isEqualTo(7);
        assertThat(reading.get(january)).isEqualTo(-1);
    }
}
