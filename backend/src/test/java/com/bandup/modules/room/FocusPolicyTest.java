package com.bandup.modules.room;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.room.policy.FocusPolicy;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;

class FocusPolicyTest {
    private static final Instant T = Instant.parse("2026-12-26T01:00:00Z");
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private final FocusPolicy policy =
            new FocusPolicy(Duration.ofMinutes(3), Duration.ofMinutes(60), Duration.ofMinutes(5));

    private static Instant at(int minutes) {
        return T.plus(Duration.ofMinutes(minutes));
    }

    @Test
    void aShortAbsenceCostsNothingAndALongOneEndsWhenLastSeen() {
        assertThat(policy.over(false, at(10), at(10), at(12))).isNull();
        assertThat(policy.over(false, at(10), at(10), at(14))).isEqualTo(at(10));
        assertThat(policy.over(true, at(10), at(10), at(14))).as("alone").isNull();
    }

    @Test
    void aForgottenPageStopsAfterAnHour() {
        assertThat(policy.over(true, at(0), at(0), at(60))).isNull();
        assertThat(policy.over(true, at(0), at(0), at(600))).isEqualTo(at(60));
        assertThat(policy.over(false, at(599), at(0), at(600))).isEqualTo(at(60));
        assertThat(policy.over(false, at(30), at(0), at(600))).as("gone before").isEqualTo(at(30));
    }

    @Test
    void midnightSplitsAStretchBetweenTwoDays() {
        // 23:50 to 00:20 in Vietnam.
        var from = Instant.parse("2026-12-26T16:50:00Z");
        assertThat(FocusPolicy.byDay(from, from.plusSeconds(1800), VIETNAM))
                .containsExactly(
                        Map.entry(LocalDate.of(2026, 12, 26), 600L),
                        Map.entry(LocalDate.of(2026, 12, 27), 1200L));
        assertThat(FocusPolicy.byDay(from, from.plusSeconds(1800), ZoneId.of("UTC")))
                .containsExactly(Map.entry(LocalDate.of(2026, 12, 26), 1800L));
    }
}
