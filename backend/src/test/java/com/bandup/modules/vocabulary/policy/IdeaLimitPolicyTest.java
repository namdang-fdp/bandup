package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.vocabulary.policy.IdeaLimitPolicy.Left;

import org.junit.jupiter.api.Test;

import java.time.Instant;

class IdeaLimitPolicyTest {
    @Test
    void theTighterLimitCounts() {
        assertThat(Left.after(0, 0).today()).isEqualTo(5);
        assertThat(Left.after(4, 0).today()).isEqualTo(1);
        assertThat(Left.after(0, 58).today()).isEqualTo(2);
        assertThat(Left.after(9, 99)).isEqualTo(new Left(0, 0));
    }

    @Test
    void everyoneSharesTheDayOfVietnam() {
        assertThat(IdeaLimitPolicy.commonDay(Instant.parse("2026-12-25T17:00:00Z")).start())
                .isEqualTo("2026-12-25T17:00:00Z");
        assertThat(IdeaLimitPolicy.commonDay(Instant.parse("2026-12-25T16:59:59Z")).start())
                .isEqualTo("2026-12-24T17:00:00Z");
    }
}
