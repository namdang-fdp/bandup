package com.bandup.modules.billing.policy;

import java.time.Instant;
import java.time.YearMonth;

/** How many uses a learner may earn by studying. */
public final class EarnedUsePolicy {
    /** What a source starts with that can be reached again and again. */
    public static final String STREAK = "STREAK:";

    private static final int PASSES_KEPT = 3;
    private static final int TRIALS_A_MONTH = 2;

    private EarnedUsePolicy() {}

    /**
     * @param left what the learner earned before and has not used
     */
    public static boolean mayKeepPasses(long left, int more) {
        return left + more <= PASSES_KEPT;
    }

    /**
     * @param earned how many trials streaks have given this month
     */
    public static boolean mayEarnTrial(String source, long earned) {
        return !source.startsWith(STREAK) || earned < TRIALS_A_MONTH;
    }

    /** Months are those of Vietnam. */
    public static Instant monthStart(Instant now) {
        return YearMonth.from(now.atZone(PlanPolicy.ZONE))
                .atDay(1)
                .atStartOfDay(PlanPolicy.ZONE)
                .toInstant();
    }
}
