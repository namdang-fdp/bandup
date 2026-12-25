package com.bandup.modules.engagement.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.engagement.enumType.ReminderKind;
import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;

class ReminderPolicyTest {
    static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    static final ZoneId PARIS = ZoneId.of("Europe/Paris");
    static final LocalDate TODAY = LocalDate.of(2026, 3, 4);

    static Instant at(String time) {
        return Instant.parse(time);
    }

    @Test
    void theNextTimeIsLaterTodayOrTomorrow() {
        var eight = LocalTime.of(20, 0);
        assertThat(ReminderPolicy.next(eight, VIETNAM, at("2026-03-04T12:59:59Z")))
                .isEqualTo("2026-03-04T13:00:00Z");
        assertThat(ReminderPolicy.next(eight, VIETNAM, at("2026-03-04T13:00:00Z")))
                .isEqualTo("2026-03-05T13:00:00Z");
        // Summer time starts on 29 March in Paris.
        assertThat(ReminderPolicy.next(eight, PARIS, at("2026-03-28T19:00:00Z")))
                .isEqualTo("2026-03-29T18:00:00Z");
    }

    @Test
    void aReminderIsNeverLate() {
        var due = at("2026-03-04T13:00:00Z");
        assertThat(ReminderPolicy.inTime(due, TODAY, VIETNAM, due.minusSeconds(1))).isFalse();
        assertThat(ReminderPolicy.inTime(due, TODAY, VIETNAM, due)).isTrue();
        assertThat(ReminderPolicy.inTime(due, TODAY, VIETNAM, due.plusSeconds(7199))).isTrue();
        assertThat(ReminderPolicy.inTime(due, TODAY, VIETNAM, due.plusSeconds(7200))).isFalse();
        var eleven = at("2026-03-04T16:00:00Z");
        assertThat(ReminderPolicy.inTime(eleven, TODAY, VIETNAM, eleven.plusSeconds(3600)))
                .as("past midnight")
                .isFalse();
    }

    @Test
    void saysWhatFitsAndStopsAfterAWeek() {
        var none = new Streak(0, 0, null);
        var some = new Streak(3, 3, TODAY.minusDays(3));
        assertThat(ReminderPolicy.kind(some, true, true, TODAY, TODAY)).isNull();
        assertThat(ReminderPolicy.kind(some, true, false, TODAY, TODAY))
                .isEqualTo(ReminderKind.GOAL_UNMET);
        assertThat(ReminderPolicy.kind(some, false, false, TODAY.minusDays(1), TODAY))
                .isEqualTo(ReminderKind.STREAK_RISK);
        assertThat(ReminderPolicy.kind(none, false, false, TODAY.minusDays(6), TODAY))
                .isEqualTo(ReminderKind.START);
        assertThat(ReminderPolicy.kind(none, false, false, TODAY.minusDays(7), TODAY))
                .isEqualTo(ReminderKind.LAST);
        assertThat(ReminderPolicy.kind(none, false, false, TODAY.minusDays(8), TODAY)).isNull();
    }
}
