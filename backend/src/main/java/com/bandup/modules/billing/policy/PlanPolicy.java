package com.bandup.modules.billing.policy;

import com.bandup.modules.billing.enumType.QuotaPeriod;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;

/** Dates of plans and quotas. Months follow the calendar in Vietnam. */
public final class PlanPolicy {
    public static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private PlanPolicy() {}

    /** From start, up to but not including end. A null end never comes. */
    public record Period(Instant start, Instant end) {}

    public static Instant addMonth(Instant at) {
        return at.atZone(ZONE).plusMonths(1).toInstant();
    }

    public static Instant minusMonth(Instant at) {
        return at.atZone(ZONE).minusMonths(1).toInstant();
    }

    /** The period whose usage counts now. A quota given once has a single period for ever. */
    public static Period period(QuotaPeriod quota, Instant startsAt, Instant now) {
        return quota == QuotaPeriod.ONCE ? new Period(Instant.EPOCH, null) : month(startsAt, now);
    }

    /** The quota month around now. Without a start it is the calendar month. */
    public static Period month(Instant startsAt, Instant now) {
        ZonedDateTime start =
                startsAt == null
                        ? now.atZone(ZONE).toLocalDate().withDayOfMonth(1).atStartOfDay(ZONE)
                        : startsAt.atZone(ZONE);
        // MONTHS.between is one short when a month ended on the last day of a shorter month.
        long passed = ChronoUnit.MONTHS.between(start, now.atZone(ZONE));
        if (!start.plusMonths(passed + 1).toInstant().isAfter(now)) passed++;
        return new Period(
                start.plusMonths(passed).toInstant(), start.plusMonths(passed + 1).toInstant());
    }

    /** What time on one plan is worth on another. */
    public static Duration convert(Duration time, long fromPrice, long toPrice) {
        return Duration.ofSeconds(time.toSeconds() * fromPrice / toPrice);
    }

    /** Part of the used quota that an upgrade takes along: the part of the month still ahead. */
    public static int carry(int used, Period month, Instant now) {
        long left = Duration.between(now, month.end()).toSeconds();
        long all = Duration.between(month.start(), month.end()).toSeconds();
        return (int) Math.ceilDiv(used * left, all);
    }
}
