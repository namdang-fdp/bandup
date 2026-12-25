package com.bandup.modules.vocabulary.policy;

import com.bandup.modules.vocabulary.entity.DailyLoad;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

/** How much one direction asks for on one day of the learner. */
public final class DailyLimitPolicy {
    private static final int WORDS = 100;
    private static final int NEW_WORDS = 10;

    private DailyLimitPolicy() {}

    /** Words that are due come first, so after a break there is nothing new until they are done. */
    public static Plan plan(DailyLoad load) {
        long room = Math.max(0, WORDS - load.done());
        long reviews = Math.min(load.due(), room);
        long unseen =
                Math.min(
                        Math.min(load.unseen(), Math.max(0, NEW_WORDS - load.begun())),
                        room - reviews);
        return new Plan((int) reviews, (int) unseen, load.due() - reviews);
    }

    /** {@code waiting} is due as well, but more than a day should hold. */
    public record Plan(int reviews, int unseen, long waiting) {}

    /** The learner's day around an instant, from midnight to midnight. */
    public record Day(LocalDate date, ZoneId zone) {
        public static Day at(Instant now, ZoneId zone) {
            return new Day(LocalDate.ofInstant(now, zone), zone);
        }

        public Instant start() {
            return date.atStartOfDay(zone).toInstant();
        }

        public Instant end() {
            return date.plusDays(1).atStartOfDay(zone).toInstant();
        }

        /** 0 is today or overdue. */
        public int until(Instant due) {
            return (int) Math.max(0, ChronoUnit.DAYS.between(date, LocalDate.ofInstant(due, zone)));
        }
    }
}
