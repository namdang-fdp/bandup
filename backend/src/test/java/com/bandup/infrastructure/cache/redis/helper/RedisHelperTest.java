package com.bandup.infrastructure.cache.redis.helper;

import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

import java.time.Duration;

class RedisHelperTest {
    private final StringRedisTemplate redis = mock(StringRedisTemplate.class);
    private final RedisHelper helper = new RedisHelper(redis);

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "key", "other:bandup:key", "Bandup:key", "bandup:", "bandup:  "})
    void invalidKey(String key) {
        assertThatIllegalArgumentException()
                .isThrownBy(() -> helper.put(key, "value", Duration.ofSeconds(1)));
        verifyNoInteractions(redis);
    }

    @Test
    void missingOrUnusableExpiry() {
        for (var ttl :
                new Duration[] {
                    null, Duration.ZERO, Duration.ofSeconds(-1), Duration.ofNanos(999999)
                }) {
            assertThatIllegalArgumentException()
                    .isThrownBy(() -> helper.put("bandup:key", "value", ttl));
        }
        verifyNoInteractions(redis);
    }

    @Test
    void writesWithExpiryInOneCall() {
        @SuppressWarnings("unchecked")
        ValueOperations<String, String> values = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(values);
        helper.put("bandup:key", "value", Duration.ofMillis(1));
        verify(redis).opsForValue();
        verify(values).set("bandup:key", "value", Duration.ofMillis(1));
        verifyNoMoreInteractions(redis, values);
    }
}
