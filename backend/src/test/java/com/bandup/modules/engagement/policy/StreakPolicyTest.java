package com.bandup.modules.engagement.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.stream.IntStream;

class StreakPolicyTest {
    /** A Monday. */
    static final LocalDate MONDAY = LocalDate.of(2026, 3, 2);

    /** Day 0 is the Monday, 7 the next one. */
    static Streak streak(int today, int... days) {
        return StreakPolicy.of(
                IntStream.of(days).mapToObj(MONDAY::plusDays).toList(), MONDAY.plusDays(today));
    }

    static Streak expected(int current, int longest, Integer since) {
        return new Streak(current, longest, since == null ? null : MONDAY.plusDays(since));
    }

    @Test
    void countsDaysInARowAndTodayIsNotLostYet() {
        assertThat(streak(0)).isEqualTo(expected(0, 0, null));
        assertThat(streak(0, 0)).isEqualTo(expected(1, 1, 0));
        assertThat(streak(2, 0, 1, 2)).isEqualTo(expected(3, 3, 0));
        assertThat(streak(3, 0, 1, 2)).isEqualTo(expected(3, 3, 0));
    }

    @Test
    void oneMissedDayAWeekDoesNoHarmAndDoesNotCount() {
        assertThat(streak(4, 0, 1, 2)).isEqualTo(expected(3, 3, 0));
        assertThat(streak(4, 0, 1, 2, 4)).isEqualTo(expected(4, 4, 0));
        assertThat(streak(5, 0, 1, 2)).isEqualTo(expected(0, 3, null));
        assertThat(streak(5, 0, 1, 2, 5)).isEqualTo(expected(1, 3, 5));
    }

    @Test
    void eachWeekHasItsOwn() {
        // Sunday and the Monday after it.
        assertThat(streak(8, 5, 8)).isEqualTo(expected(2, 2, 5));
        assertThat(streak(9, 5, 9)).isEqualTo(expected(1, 1, 9));
    }

    /** The second miss of a week gives up only what came before the first one. */
    @Test
    void aSecondMissKeepsWhatLiesBetweenBoth() {
        assertThat(streak(5, 0, 2, 3, 5)).isEqualTo(expected(3, 3, 2));
    }

    @Test
    void aLongBreakStartsOver() {
        assertThat(streak(400, 0, 1)).isEqualTo(expected(0, 2, null));
        assertThat(streak(400, 0, 1, 400)).isEqualTo(expected(1, 2, 400));
    }
}
