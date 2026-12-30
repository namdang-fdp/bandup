package com.bandup.infrastructure.ai;

import static com.bandup.infrastructure.ai.SpeechAccount.FREE;
import static com.bandup.infrastructure.ai.SpeechAccount.PAID;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

class SpeechGateTest {
    private static final long TWO_HOURS = 7200;

    private final AiServiceAdapter ai = mock();
    private final SpeechLimit limit = mock();
    private final SpeechGate gate = new SpeechGate(ai, limit);

    @BeforeEach
    void limits() {
        when(limit.freeHours()).thenReturn(BigDecimal.TWO);
        when(limit.paidUsd()).thenReturn(BigDecimal.TEN);
        when(limit.paidShadowingUsd()).thenReturn(BigDecimal.valueOf(7));
        when(limit.paidFreeUsd()).thenReturn(BigDecimal.valueOf(8));
    }

    private static AiServiceAdapter.Usage row(
            String provider, String unit, String usd, long quantity) {
        return new AiServiceAdapter.Usage(
                LocalDate.EPOCH,
                "any",
                provider,
                "any",
                unit,
                1,
                0,
                new BigDecimal(usd),
                quantity,
                0);
    }

    private void used(long seconds, String usd) {
        when(ai.usage(any(), any(), isNull()))
                .thenReturn(
                        List.of(
                                row("azure-speech", "SECOND", "0", seconds - 10),
                                row("azure-speech", "SECOND", "0", 10),
                                row("azure-speech", "CHARACTER", "0", 400_000),
                                row("azure-speech-s0", "SECOND", usd, 90_000),
                                row("azure-speech-s0", "CHARACTER", "0.5", 33_000),
                                row("aws", "SECOND", "20", 90_000),
                                row("foundry", "TOKEN", "20", 90_000)));
    }

    @ParameterizedTest
    @CsvSource({
        "7199, 0, FREE PAID, FREE PAID",
        "7200, 0, PAID, PAID",
        "10, 6.49, FREE PAID, FREE PAID",
        "10, 6.5, FREE, FREE PAID",
        "10, 9.49, FREE, FREE PAID",
        "10, 9.5, FREE, FREE",
        "7200, 6.5, '', PAID",
        "7200, 9.5, '', ''",
    })
    void eachKeyEndsAtItsLimit(long seconds, String usd, String shadowing, String rooms) {
        used(seconds, usd);
        assertThat(gate.shadowing()).isEqualTo(accounts(shadowing));
        assertThat(gate.rooms()).isEqualTo(accounts(rooms));
    }

    private static List<SpeechAccount> accounts(String names) {
        return names.isEmpty()
                ? List.of()
                : List.of(names.split(" ")).stream().map(SpeechAccount::valueOf).toList();
    }

    @Test
    void theFreePlanStopsBeforeThosePaying() {
        used(10, "7.4");
        assertThat(gate.trials()).containsExactly(FREE, PAID);
        used(10, "7.5");
        assertThat(new SpeechGate(ai, limit).trials()).containsExactly(FREE);
        used(TWO_HOURS, "7.5");
        var late = new SpeechGate(ai, limit);
        assertThat(late.trials()).isEmpty();
        assertThat(late.rooms()).containsExactly(PAID);
        // The limit of everything holds for its part too.
        when(limit.paidUsd()).thenReturn(BigDecimal.ZERO);
        used(10, "0");
        assertThat(new SpeechGate(ai, limit).trials()).containsExactly(FREE);
    }

    @Test
    void zeroSwitchesThePaidKeyOff() {
        used(10, "0");
        when(limit.paidUsd()).thenReturn(BigDecimal.ZERO);
        assertThat(gate.rooms()).containsExactly(FREE);
        // The limit of everything holds for its part too.
        assertThat(gate.shadowing()).containsExactly(FREE);
    }

    @Test
    void withoutTheLedgerNobodySpendsMoney() {
        when(ai.usage(any(), any(), any())).thenThrow(new AiUnavailableException("DOWN"));
        assertThat(gate.rooms()).containsExactly(FREE);
        assertThat(gate.shadowing()).containsExactly(FREE);
    }

    @Test
    void aRaisedLimitHoldsAtOnce() {
        used(TWO_HOURS, "9.5");
        assertThat(gate.rooms()).isEmpty();
        when(limit.paidUsd()).thenReturn(BigDecimal.valueOf(20));
        assertThat(gate.rooms()).containsExactly(PAID);
    }
}
