package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.vocabulary.entity.DailyLoad;
import com.bandup.modules.vocabulary.enumType.ReviewDirection;
import com.bandup.modules.vocabulary.policy.DailyLimitPolicy.Day;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;

class DailyLimitPolicyTest {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    @ParameterizedTest
    @CsvSource({
        // due, unseen, done, begun -> reviews, new, waiting
        "0, 0, 0, 0, 0, 0, 0",
        "12, 50, 0, 0, 12, 10, 0",
        "12, 3, 0, 0, 12, 3, 0",
        "12, 50, 4, 4, 12, 6, 0",
        "12, 50, 30, 25, 12, 0, 0",
        "95, 50, 0, 0, 95, 5, 0",
        "340, 50, 0, 0, 100, 0, 240",
        "240, 50, 100, 0, 0, 0, 240",
        "5, 50, 130, 0, 0, 0, 5",
    })
    void staysWithinADay(
            long due, long unseen, long done, long begun, int reviews, int fresh, long waiting) {
        var load = new DailyLoad(ReviewDirection.EN_VI, due, unseen, done, begun);
        assertThat(DailyLimitPolicy.plan(load))
                .isEqualTo(new DailyLimitPolicy.Plan(reviews, fresh, waiting));
    }

    @Test
    void aDayRunsFromMidnightToMidnightWhereTheLearnerIs() {
        var lateEvening = Instant.parse("2026-12-25T16:59:59Z");
        var day = Day.at(lateEvening, VIETNAM);
        assertThat(day.end()).isEqualTo("2026-12-25T17:00:00Z");
        assertThat(day.start()).isEqualTo("2026-12-24T17:00:00Z");
        assertThat(Day.at(lateEvening.plusSeconds(1), VIETNAM).start()).isEqualTo(day.end());
        assertThat(Day.at(lateEvening, ZoneId.of("America/New_York")).start())
                .isEqualTo("2026-12-25T05:00:00Z");

        assertThat(day.until(Instant.parse("2026-12-01T00:00:00Z"))).isZero();
        assertThat(day.until(day.end().minusMillis(1))).isZero();
        assertThat(day.until(day.end())).isEqualTo(1);
        assertThat(day.until(day.end().plus(Duration.ofDays(6)))).isEqualTo(7);
    }

    @Test
    void theDayTheClocksChangeIsNotTwentyFourHours() {
        var day = Day.at(Instant.parse("2026-03-29T12:00:00Z"), ZoneId.of("Europe/Paris"));
        assertThat(Duration.between(day.start(), day.end())).isEqualTo(Duration.ofHours(23));
    }
}
