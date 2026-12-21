package com.bandup.infrastructure.cache.redis.helper;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

import java.time.Duration;

@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public final class RedisHelper {
    private static final String PREFIX = "bandup:";
    StringRedisTemplate redis;

    public void put(String key, String value, Duration ttl) {
        if (key == null || !key.startsWith(PREFIX) || key.substring(PREFIX.length()).isBlank()) {
            throw new IllegalArgumentException("Expected a named bandup: key");
        }
        if (ttl == null || ttl.compareTo(Duration.ofMillis(1)) < 0) {
            throw new IllegalArgumentException("Expected a TTL of at least one millisecond");
        }
        redis.opsForValue().set(key, value, ttl);
    }
}
