package com.bandup.modules.engagement.policy;

import com.bandup.modules.engagement.enumType.Badge;
import com.bandup.modules.engagement.enumType.BadgeKind;
import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/** What studying earns. A milestone is named after its streak, so a new streak earns again. */
public final class RewardPolicy {
    private static final int PASS_DAYS = 3;
    private static final int TRIAL_DAYS = 7;

    /** Each gives one speaking trial, once. */
    private static final Set<Badge> TRIAL_BADGES =
            EnumSet.of(Badge.STREAK_7, Badge.TESTS_10, Badge.XP_500);

    /**
     * Something ahead that gives a speaking trial.
     *
     * @param share how much of the way is done
     */
    public record Goal(String source, BadgeKind kind, int progress, int target, double share) {}

    private RewardPolicy() {}

    /** A fast pass for the speaking room every three days. */
    public static Optional<String> pass(Streak streak) {
        return milestone(streak, PASS_DAYS);
    }

    public static boolean givesTrial(Badge badge) {
        return TRIAL_BADGES.contains(badge);
    }

    /**
     * What has given a speaking trial by now: badges, and every seven days in a row after the first
     * seven.
     *
     * @param earned the badges of the learner and their days
     */
    public static List<String> trials(Map<Badge, LocalDate> earned, Streak streak) {
        var sources = new ArrayList<String>();
        for (var badge : TRIAL_BADGES) if (earned.containsKey(badge)) sources.add(sourceOf(badge));
        milestone(streak, TRIAL_DAYS)
                .filter(source -> !firstWeek(earned, streak))
                .ifPresent(sources::add);
        return sources;
    }

    /** The first seven days ever are those of the badge. */
    private static boolean firstWeek(Map<Badge, LocalDate> earned, Streak streak) {
        var badge = earned.get(Badge.STREAK_7);
        return streak.current() < 2 * TRIAL_DAYS
                && (badge == null || !badge.isBefore(streak.since()));
    }

    /**
     * What gives the next speaking trial, the closest first.
     *
     * @param reached how far the learner is towards the badges of each kind
     */
    public static List<Goal> ahead(
            Map<Badge, LocalDate> earned, Map<BadgeKind, Integer> reached, Streak streak) {
        var goals = new ArrayList<Goal>();
        for (var badge : TRIAL_BADGES) {
            if (earned.containsKey(badge)) continue;
            int progress = Math.min(reached.get(badge.getKind()), badge.getTarget());
            goals.add(
                    new Goal(
                            sourceOf(badge),
                            badge.getKind(),
                            progress,
                            badge.getTarget(),
                            (double) progress / badge.getTarget()));
        }
        if (earned.containsKey(Badge.STREAK_7)) {
            int done = streak.current() % TRIAL_DAYS;
            int target = streak.current() - done + TRIAL_DAYS;
            goals.add(
                    new Goal(
                            sourceOf(streak, target),
                            BadgeKind.STREAK,
                            streak.current(),
                            target,
                            (double) done / TRIAL_DAYS));
        }
        goals.sort(Comparator.comparingDouble(Goal::share).reversed());
        return goals;
    }

    /** Only the latest one: older ones were earned then, or there was no room for them. */
    private static Optional<String> milestone(Streak streak, int every) {
        int days = streak.current() - streak.current() % every;
        return days == 0 ? Optional.empty() : Optional.of(sourceOf(streak, days));
    }

    private static String sourceOf(Streak streak, int days) {
        return "STREAK:" + streak.since() + ":" + days;
    }

    private static String sourceOf(Badge badge) {
        return "BADGE:" + badge;
    }
}
