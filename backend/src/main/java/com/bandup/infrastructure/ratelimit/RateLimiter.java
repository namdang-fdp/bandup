package com.bandup.infrastructure.ratelimit;

import com.bandup.common.exception.ApiException;
import com.bandup.common.exception.CommonError;

import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;

import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.BucketConfiguration;
import io.github.bucket4j.TimeMeter;
import io.github.bucket4j.caffeine.Bucket4jCaffeine;
import io.github.bucket4j.distributed.ExpirationAfterWriteStrategy;
import io.github.bucket4j.distributed.proxy.ProxyManager;

/**
 * Token buckets per user. Tokens return steadily, so a full minute's worth is not regained at once.
 */
@Component
public class RateLimiter {
    private record Key(String name, UUID userId) {}

    // shortcut: counters live in this process and restart empty, use Bucket4j's Redis module before
    // running a second backend instance.
    private final ProxyManager<Key> buckets;

    public RateLimiter() {
        this(TimeMeter.SYSTEM_MILLISECONDS);
    }

    RateLimiter(TimeMeter clock) {
        buckets =
                Bucket4jCaffeine.<Key>builderFor(Caffeine.newBuilder())
                        .clientClock(clock)
                        // A full bucket equals a new one, so it can be forgotten.
                        .expirationAfterWrite(
                                ExpirationAfterWriteStrategy.basedOnTimeForRefillingBucketUpToMax(
                                        Duration.ofMinutes(1)))
                        .build();
    }

    /** Counts one call. Check permissions first, so only allowed callers use up their limit. */
    public void check(RateLimit limit, UUID userId) {
        var probe =
                buckets.getProxy(new Key(limit.name(), userId), () -> configuration(limit))
                        .tryConsumeAndReturnRemaining(1);
        if (probe.isConsumed()) return;
        long seconds = Math.ceilDiv(probe.getNanosToWaitForRefill(), 1_000_000_000L);
        throw new ApiException(CommonError.RATE_LIMITED, Map.of("retryAfterSeconds", seconds));
    }

    private static BucketConfiguration configuration(RateLimit limit) {
        return BucketConfiguration.builder()
                .addLimit(minute ->
                        minute.capacity(limit.perMinute())
                                .refillGreedy(limit.perMinute(), Duration.ofMinutes(1)))
                .addLimit(day ->
                        day.capacity(limit.perDay())
                                .refillGreedy(limit.perDay(), Duration.ofDays(1)))
                .build();
    }
}
