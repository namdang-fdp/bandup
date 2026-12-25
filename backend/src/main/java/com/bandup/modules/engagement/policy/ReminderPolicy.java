package com.bandup.modules.engagement.policy;

import com.bandup.modules.engagement.enumType.ReminderKind;
import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

/** When to remind whom, and of what. */
public final class ReminderPolicy {
    /** A reminder later than this is not sent any more. */
    private static final Duration LATEST = Duration.ofHours(2);

    /** After this many days without studying comes the last one. */
    private static final int PATIENCE_DAYS = 7;

    private ReminderPolicy() {}

    /** The next time the learner's clock shows {@code time}. */
    public static Instant next(LocalTime time, ZoneId zone, Instant now) {
        var today = LocalDate.ofInstant(now, zone);
        var at = today.atTime(time).atZone(zone).toInstant();
        return at.isAfter(now) ? at : today.plusDays(1).atTime(time).atZone(zone).toInstant();
    }

    /** Whether a reminder for this moment of this day may still go out. */
    public static boolean inTime(Instant scheduled, LocalDate day, ZoneId zone, Instant now) {
        return !now.isBefore(scheduled)
                && now.isBefore(scheduled.plus(LATEST))
                && LocalDate.ofInstant(now, zone).equals(day);
    }

    /**
     * Null when there is nothing to say.
     *
     * @param lastDay when the learner last studied or turned the reminders on
     */
    public static ReminderKind kind(
            Streak streak,
            boolean learnedToday,
            boolean goalMet,
            LocalDate lastDay,
            LocalDate today) {
        if (goalMet) return null;
        if (learnedToday) return ReminderKind.GOAL_UNMET;
        long idle = ChronoUnit.DAYS.between(lastDay, today);
        if (idle > PATIENCE_DAYS) return null;
        if (idle == PATIENCE_DAYS) return ReminderKind.LAST;
        return streak.current() > 0 ? ReminderKind.STREAK_RISK : ReminderKind.START;
    }
}
