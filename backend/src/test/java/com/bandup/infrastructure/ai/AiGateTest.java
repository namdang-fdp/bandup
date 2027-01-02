package com.bandup.infrastructure.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

class AiGateTest {
    private final AiServiceAdapter ai = mock();
    private final AiLimit limit = mock();
    private final AiGate gate = new AiGate(ai, limit);

    @BeforeEach
    void configured() {
        when(ai.configured()).thenReturn(true);
        when(limit.monthlyUsd()).thenReturn(Optional.of(new BigDecimal("10")));
    }

    private void spent(String... usd) {
        when(ai.costs(any(), any()))
                .thenReturn(
                        List.of(usd).stream()
                                .map(sum -> new AiServiceAdapter.Cost("test", new BigDecimal(sum)))
                                .toList());
    }

    @Test
    void stopsAtTheLimitAndOpensWhenItIsRaised() {
        spent("6.5", "3.5");
        assertThat(gate.accepting()).isFalse();
        when(limit.monthlyUsd()).thenReturn(Optional.of(new BigDecimal("10.01")));
        assertThat(gate.accepting()).isTrue();
    }

    @Test
    void preparingContentDoesNotCount() {
        when(ai.costs(any(), any()))
                .thenReturn(
                        List.of(
                                new AiServiceAdapter.Cost("clip-preparation", BigDecimal.TEN),
                                new AiServiceAdapter.Cost("clip-translation", BigDecimal.TEN),
                                new AiServiceAdapter.Cost("word-sound", BigDecimal.TEN),
                                new AiServiceAdapter.Cost("speech-assessment", BigDecimal.ONE)));
        assertThat(gate.accepting()).isTrue();
        when(limit.monthlyUsd()).thenReturn(Optional.of(BigDecimal.ONE));
        assertThat(gate.accepting()).isFalse();
    }

    @Test
    void withoutALimitNobodyAsksTheLedger() {
        when(limit.monthlyUsd()).thenReturn(Optional.empty());
        assertThat(gate.accepting()).isTrue();
        verify(ai, never()).costs(any(), any());
    }

    @Test
    void anUnknownSumCountsAsTooMuch() {
        when(ai.costs(any(), any())).thenThrow(new AiUnavailableException("DOWN"));
        assertThat(gate.accepting()).isFalse();
    }

    @Test
    void theMonthBeginsInVietnam() {
        assertThat(AiGate.startOfMonth(Instant.parse("2026-12-31T16:59:59Z")))
                .isEqualTo("2026-11-30T17:00:00Z");
        assertThat(AiGate.startOfMonth(Instant.parse("2026-12-31T17:00:00Z")))
                .isEqualTo("2026-12-31T17:00:00Z");
    }
}
