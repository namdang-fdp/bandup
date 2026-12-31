package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.api.dto.LatestPart;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

class ReadingReturnPolicyTest {
    private static final Instant NOW = Instant.parse("2026-12-30T08:00:00Z");
    private static final UUID TEST = UUID.randomUUID();

    private static boolean ripe(UUID open, String raw, Duration ago, boolean again) {
        var score = raw == null ? null : new BigDecimal(raw);
        var max = raw == null ? null : new BigDecimal("13.00");
        return ReadingReturnPolicy.ripe(
                new LatestPart(
                        UUID.randomUUID(),
                        TEST,
                        open,
                        "READING_PASSAGE_1",
                        score,
                        max,
                        NOW.minus(ago),
                        again),
                NOW);
    }

    @Test
    void needsEveryCondition() {
        var week = Duration.ofDays(7);
        assertThat(ripe(TEST, "11", week, false)).isTrue();
        assertThat(ripe(TEST, "11", week.minusSeconds(1), false)).isFalse();
        assertThat(ripe(TEST, "13", week, false)).as("all right").isFalse();
        assertThat(ripe(TEST, null, week, false)).as("not marked").isFalse();
        assertThat(ripe(TEST, "11", week, true)).as("in progress").isFalse();
        assertThat(ripe(null, "11", week, false)).as("closed").isFalse();
    }

    @Test
    void eightInTenWordsAreEnough() {
        assertThat(ReadingReturnPolicy.known(8, 10)).isTrue();
        assertThat(ReadingReturnPolicy.known(10, 13)).isFalse();
        assertThat(ReadingReturnPolicy.known(11, 13)).isTrue();
        assertThat(ReadingReturnPolicy.known(0, 0)).isFalse();
    }
}
