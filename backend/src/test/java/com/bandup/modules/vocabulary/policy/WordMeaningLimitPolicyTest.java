package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import java.time.Instant;

class WordMeaningLimitPolicyTest {
    @Test
    void theTightestLimitCounts() {
        assertThat(WordMeaningLimitPolicy.left(0, 0)).isEqualTo(30);
        assertThat(WordMeaningLimitPolicy.left(45, 0)).isEqualTo(15);
        assertThat(WordMeaningLimitPolicy.left(0, 1498)).isEqualTo(2);
        assertThat(WordMeaningLimitPolicy.left(75, 1600)).isZero();
    }

    @Test
    void aDayBeginsInVietnam() {
        assertThat(WordMeaningLimitPolicy.dayStart(Instant.parse("2026-12-25T17:00:00Z")))
                .isEqualTo("2026-12-25T17:00:00Z");
        assertThat(WordMeaningLimitPolicy.dayStart(Instant.parse("2026-12-25T16:59:59Z")))
                .isEqualTo("2026-12-24T17:00:00Z");
    }
}
