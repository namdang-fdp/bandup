package com.bandup.modules.engagement.policy;

import com.bandup.modules.engagement.policy.StreakPolicy.Streak;

import java.util.Optional;

/** What a streak earns. A milestone is named after its streak, so a new streak earns again. */
public final class RewardPolicy {
    private static final int PASS_DAYS = 3;

    private RewardPolicy() {}

    /** A fast pass for the speaking room every three days. */
    public static Optional<String> pass(Streak streak) {
        return milestone(streak, PASS_DAYS);
    }

    /** Only the latest one: older ones were earned then, or there was no room for them. */
    private static Optional<String> milestone(Streak streak, int every) {
        int days = streak.current() - streak.current() % every;
        return days == 0 ? Optional.empty() : Optional.of("STREAK:" + streak.since() + ":" + days);
    }
}
