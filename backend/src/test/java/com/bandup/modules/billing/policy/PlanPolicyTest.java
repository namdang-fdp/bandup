package com.bandup.modules.billing.policy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;

class PlanPolicyTest {
    static Instant vn(String local) {
        return LocalDateTime.parse(local).atZone(ZoneId.of("Asia/Ho_Chi_Minh")).toInstant();
    }

    @Test
    void aMonthBoughtOnThe31stEndsOnTheLastDayOfAShorterMonth() {
        assertThat(PlanPolicy.addMonth(vn("2026-01-31T10:00"))).isEqualTo(vn("2026-02-28T10:00"));
        assertThat(PlanPolicy.addMonth(vn("2026-02-28T10:00"))).isEqualTo(vn("2026-03-28T10:00"));
        // 18:00Z on 31 January is already 1 February in Vietnam.
        assertThat(PlanPolicy.addMonth(Instant.parse("2026-01-31T18:00:00Z")))
                .isEqualTo(Instant.parse("2026-02-28T18:00:00Z"));
    }

    @Test
    void theQuotaMonthStartsWhenThePlanStarted() {
        var bought = vn("2026-01-31T10:00");
        assertThat(PlanPolicy.month(bought, vn("2026-02-28T09:59")).start()).isEqualTo(bought);
        var second = PlanPolicy.month(bought, vn("2026-02-28T10:00"));
        assertThat(second.start()).isEqualTo(vn("2026-02-28T10:00"));
        assertThat(second.end()).isEqualTo(vn("2026-03-31T10:00"));
        assertThat(PlanPolicy.month(vn("2026-01-05T10:00"), vn("2026-02-05T09:00")).start())
                .isEqualTo(vn("2026-01-05T10:00"));
        assertThat(PlanPolicy.month(bought, bought).start()).isEqualTo(bought);
    }

    @Test
    void withoutAStartItIsTheCalendarMonthInVietnam() {
        var month = PlanPolicy.month(null, Instant.parse("2026-12-31T18:00:00Z"));
        assertThat(month.start()).isEqualTo(Instant.parse("2026-12-31T17:00:00Z"));
        assertThat(month.end()).isEqualTo(Instant.parse("2027-01-31T17:00:00Z"));
    }

    @Test
    void timeConvertsByPrice() {
        assertThat(PlanPolicy.convert(Duration.ofDays(20), 79_000, 99_000))
                .isEqualTo(Duration.ofSeconds(1_378_909));
        assertThat(PlanPolicy.convert(Duration.ofDays(20), 99_000, 99_000))
                .isEqualTo(Duration.ofDays(20));
    }

    @Test
    void usageCarriesOverByTheTimeLeftRoundedUp() {
        var start = vn("2026-04-01T00:00");
        var month = PlanPolicy.month(start, start);
        assertThat(PlanPolicy.carry(20, month, start)).isEqualTo(20);
        assertThat(PlanPolicy.carry(20, month, vn("2026-04-28T00:00"))).isEqualTo(2);
        assertThat(PlanPolicy.carry(0, month, start)).isZero();
        assertThat(PlanPolicy.carry(1, month, vn("2026-04-30T23:59"))).isEqualTo(1);
    }
}
