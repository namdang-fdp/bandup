package com.bandup.modules.engagement.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.engagement.enumType.Badge;
import com.bandup.modules.engagement.enumType.BadgeKind;
import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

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

    static final Map<Badge, LocalDate> WEEK = Map.of(Badge.STREAK_7, DAY.plusDays(6));

    static List<String> trials(Map<Badge, LocalDate> earned, int days, LocalDate since) {
        return RewardPolicy.trials(earned, new Streak(days, 50, since));
    }

    @Test
    void eachOfThreeBadgesEarnsATrial() {
        assertThat(trials(Map.of(), 0, null)).isEmpty();
        assertThat(trials(Map.of(Badge.STREAK_3, DAY, Badge.TESTS_1, DAY), 3, DAY)).isEmpty();
        assertThat(trials(Map.of(Badge.TESTS_10, DAY, Badge.XP_500, DAY), 3, DAY))
                .containsExactly("BADGE:TESTS_10", "BADGE:XP_500");
    }

    @Test
    void theFirstWeekIsThatOfTheBadgeAndEveryOtherEarnsAgain() {
        assertThat(trials(WEEK, 7, DAY)).containsExactly("BADGE:STREAK_7");
        assertThat(trials(WEEK, 13, DAY)).containsExactly("BADGE:STREAK_7");
        assertThat(trials(WEEK, 14, DAY)).containsExactly("BADGE:STREAK_7", "STREAK:2026-03-02:14");
        assertThat(trials(WEEK, 6, DAY.plusDays(20))).containsExactly("BADGE:STREAK_7");
        assertThat(trials(WEEK, 7, DAY.plusDays(20)))
                .containsExactly("BADGE:STREAK_7", "STREAK:2026-03-22:7");
    }

    @Test
    void theClosestGoalComesFirst() {
        var reached = Map.of(BadgeKind.STREAK, 2, BadgeKind.TESTS, 9, BadgeKind.XP, 100);
        assertThat(RewardPolicy.ahead(Map.of(), reached, new Streak(2, 2, DAY)))
                .extracting(goal -> goal.kind() + " " + goal.progress() + "/" + goal.target())
                .containsExactly("TESTS 9/10", "STREAK 2/7", "XP 100/500");
        assertThat(RewardPolicy.ahead(WEEK, reached, new Streak(13, 13, DAY)).getFirst().source())
                .isEqualTo("BADGE:TESTS_10");
        assertThat(RewardPolicy.ahead(WEEK, reached, new Streak(0, 13, null)))
                .extracting(goal -> goal.kind() + " " + goal.progress() + "/" + goal.target())
                .containsExactly("TESTS 9/10", "XP 100/500", "STREAK 0/7");
    }
}
