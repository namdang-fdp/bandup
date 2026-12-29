package com.bandup.modules.engagement.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

class RewardPolicyTest {
    static final LocalDate DAY = LocalDate.of(2026, 3, 2);

    static String pass(int days, LocalDate since) {
        return RewardPolicy.pass(new Streak(days, 50, since)).orElse(null);
    }

    @Test
    void aPassComesEveryThreeDaysAndBelongsToItsStreak() {
        assertThat(pass(0, null)).isNull();
        assertThat(pass(2, DAY)).isNull();
        assertThat(pass(3, DAY)).isEqualTo("STREAK:2026-03-02:3");
        assertThat(pass(5, DAY)).isEqualTo("STREAK:2026-03-02:3");
        assertThat(pass(6, DAY)).isEqualTo("STREAK:2026-03-02:6");
        assertThat(pass(3, DAY.plusDays(20))).isEqualTo("STREAK:2026-03-22:3");
    }
}
