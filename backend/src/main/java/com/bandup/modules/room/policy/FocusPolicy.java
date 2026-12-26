package com.bandup.modules.room.policy;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.Map;
import java.util.TreeMap;

/**
 * When a session that nobody ended is over, so a forgotten tab does not collect hours.
 *
 * @param absent how long somebody in a room may be without a connection; coming back in time costs
 *     nothing, so neither does a deploy
 * @param idle how long nobody has to touch anything
 * @param settled how long after its end a stretch is final and other modules hear of it
 */
@ConfigurationProperties("bandup.room.focus")
public record FocusPolicy(Duration absent, Duration idle, Duration settled) {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    public Instant idleAt(Instant lastActive) {
        return lastActive.plus(idle);
    }

    /**
     * The moment the session ended, or null while it goes on. Alone, a phone with a dark screen has
     * no connection and still counts.
     */
    public Instant over(boolean alone, Instant lastSeen, Instant lastActive, Instant now) {
        Instant end = null;
        if (!alone && lastSeen.plus(absent).isBefore(now)) end = lastSeen;
        if (idleAt(lastActive).isBefore(now) && (end == null || idleAt(lastActive).isBefore(end)))
            end = idleAt(lastActive);
        return end;
    }

    /** Monday in Vietnam, one moment for a whole room. */
    public static Instant weekStart(Instant now) {
        return now.atZone(ZONE)
                .toLocalDate()
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
                .atStartOfDay(ZONE)
                .toInstant();
    }

    /** Seconds of a stretch between two moments; one that runs has no end. */
    public static long within(Instant start, Instant end, Instant from, Instant now) {
        var first = start.isBefore(from) ? from : start;
        return Math.max(0, Duration.between(first, end == null ? now : end).toSeconds());
    }

    /** Seconds by the learner's own days: a stretch across midnight belongs to both. */
    public static Map<LocalDate, Long> byDay(Instant from, Instant to, ZoneId zone) {
        var days = new TreeMap<LocalDate, Long>();
        for (var day = from.atZone(zone).toLocalDate(); from.isBefore(to); day = day.plusDays(1)) {
            var midnight = day.plusDays(1).atStartOfDay(zone).toInstant();
            var end = midnight.isBefore(to) ? midnight : to;
            days.put(day, Duration.between(from, end).toSeconds());
            from = end;
        }
        return days;
    }
}
