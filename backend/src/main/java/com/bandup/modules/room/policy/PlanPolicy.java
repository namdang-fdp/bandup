package com.bandup.modules.room.policy;

import com.bandup.modules.room.entity.StudyPlan;
import com.bandup.modules.room.enumType.PlanRepeat;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.function.Predicate;

/**
 * When a study time comes round. A repeated one keeps its hour in the zone of whoever planned it,
 * also when their clocks change.
 */
public final class PlanPolicy {
    /** How long before the start a reminder goes out. */
    public static final Duration AHEAD = Duration.ofMinutes(10);

    /** Whoever began the test a little early may still share the score. */
    public static final Duration EARLY = Duration.ofHours(1);

    private PlanPolicy() {}

    /** The start of the one that runs now or comes next; the only one once that is over. */
    public static Instant next(StudyPlan plan, Instant now) {
        return find(plan, now, start -> start.plus(plan.length()).isAfter(now));
    }

    /** The start of the last one that has begun, or is about to. Null before the first. */
    public static Instant latest(StudyPlan plan, Instant now) {
        var limit = now.plus(EARLY);
        if (plan.getFirstAt().isAfter(limit)) return null;
        if (plan.getRepeats() == PlanRepeat.NONE) return plan.getFirstAt();
        // The one after it is the first that has not begun.
        var following = find(plan, limit, start -> start.isAfter(limit));
        return at(plan, count(plan, following) - 1);
    }

    private static Instant find(StudyPlan plan, Instant near, Predicate<Instant> wanted) {
        if (plan.getRepeats() == PlanRepeat.NONE) return plan.getFirstAt();
        // Close enough whatever the clocks did, and never too far.
        long round = Math.max(0, count(plan, near) - 2);
        while (round > 0 && wanted.test(at(plan, round - 1))) round--;
        while (!wanted.test(at(plan, round))) round++;
        return at(plan, round);
    }

    private static long count(StudyPlan plan, Instant start) {
        var zone = ZoneId.of(plan.getZone());
        long days =
                ChronoUnit.DAYS.between(
                        plan.getFirstAt().atZone(zone).toLocalDate(),
                        start.atZone(zone).toLocalDate());
        return days / (plan.getRepeats() == PlanRepeat.WEEKLY ? 7 : 1);
    }

    private static Instant at(StudyPlan plan, long round) {
        var first = plan.getFirstAt().atZone(ZoneId.of(plan.getZone()));
        return (plan.getRepeats() == PlanRepeat.WEEKLY
                        ? first.plusWeeks(round)
                        : first.plusDays(round))
                .toInstant();
    }
}
