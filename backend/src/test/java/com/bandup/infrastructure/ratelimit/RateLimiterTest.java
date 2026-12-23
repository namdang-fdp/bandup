package com.bandup.infrastructure.ratelimit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Duration;
import java.util.Collections;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;

import io.github.bucket4j.TimeMeter;

class RateLimiterTest {
    private static final RateLimit LIMIT = new RateLimit("test-upload", 20, 100);

    private final AtomicLong now = new AtomicLong(Duration.ofDays(20_000).toNanos());
    private final RateLimiter limiter =
            new RateLimiter(
                    new TimeMeter() {
                        public long currentTimeNanos() {
                            return now.get();
                        }

                        public boolean isWallClockBased() {
                            return true;
                        }
                    });
    private final UUID user = UUID.randomUUID();

    /** Zero when the call passes, else the seconds to wait. */
    private long call(RateLimit limit, UUID caller) {
        try {
            limiter.check(limit, caller);
            return 0;
        } catch (ApiException e) {
            assertThat(ReflectionTestUtils.getField(e, "code")).isEqualTo(CommonError.RATE_LIMITED);
            var details = (Map<?, ?>) ReflectionTestUtils.getField(e, "details");
            return (Long) details.get("retryAfterSeconds");
        }
    }

    private void pass(RateLimit limit, UUID caller, int times) {
        for (int i = 0; i < times; i++) assertThat(call(limit, caller)).as("call " + i).isZero();
    }

    @Test
    void refusesAboveTheMinuteLimit() {
        pass(LIMIT, user, 20);
        long wait = call(LIMIT, user);
        assertThat(wait).isBetween(1L, 60L);
        now.addAndGet(Duration.ofSeconds(wait).toNanos());
        pass(LIMIT, user, 1);
        assertThat(call(LIMIT, user)).isPositive();
        now.addAndGet(Duration.ofMinutes(1).toNanos());
        pass(LIMIT, user, 20);
    }

    @Test
    void refusesAboveTheDayLimit() {
        var daily = new RateLimit("test-daily", 20, 3);
        pass(daily, user, 3);
        assertThat(call(daily, user)).isEqualTo(Duration.ofHours(8).toSeconds());
        now.addAndGet(Duration.ofMinutes(5).toNanos());
        assertThat(call(daily, user)).isPositive();
        now.addAndGet(Duration.ofDays(1).toNanos());
        pass(daily, user, 3);
    }

    @Test
    void keepsUsersAndNamesApart() {
        pass(LIMIT, user, 20);
        assertThat(call(LIMIT, user)).isPositive();
        pass(LIMIT, UUID.randomUUID(), 20);
        pass(new RateLimit("test-other", 20, 100), user, 20);
    }

    @Test
    void giveBackReturnsOneCall() {
        pass(LIMIT, user, 20);
        limiter.giveBack(LIMIT, user);
        pass(LIMIT, user, 1);
        assertThat(call(LIMIT, user)).isPositive();
    }

    @Test
    void giveBackNeverExceedsTheLimit() {
        for (int i = 0; i < 5; i++) limiter.giveBack(LIMIT, user);
        pass(LIMIT, user, 20);
        assertThat(call(LIMIT, user)).isPositive();
    }

    @Test
    void concurrentCallsStayWithinTheLimit() throws Exception {
        Callable<Long> call = () -> call(LIMIT, user);
        int passed = 0;
        try (var pool = Executors.newFixedThreadPool(16)) {
            for (var result : pool.invokeAll(Collections.nCopies(100, call)))
                if (result.get() == 0) passed++;
        }
        assertThat(passed).isEqualTo(20);
    }

    @Test
    void worksWithTheSystemClock() {
        var real = new RateLimiter();
        assertThatCode(() -> real.check(LIMIT, user)).doesNotThrowAnyException();
    }
}
