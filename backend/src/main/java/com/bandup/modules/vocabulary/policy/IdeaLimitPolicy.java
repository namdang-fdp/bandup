package com.bandup.modules.vocabulary.policy;

import com.bandup.modules.vocabulary.policy.DailyLimitPolicy.Day;

import java.time.Instant;
import java.time.ZoneId;

/** How many answers get feedback on one day. */
public final class IdeaLimitPolicy {
    private static final int PER_LEARNER = 5;

    /** Caps the bill however many accounts one makes. */
    private static final int ALL_TOGETHER = 60;

    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private IdeaLimitPolicy() {}

    /** The day that all learners share. */
    public static Day commonDay(Instant now) {
        return Day.at(now, VIETNAM);
    }

    /** What is left for one learner, and for everyone. */
    public record Left(int own, int common) {
        public static Left after(long own, long common) {
            return new Left(
                    (int) Math.max(0, PER_LEARNER - own), (int) Math.max(0, ALL_TOGETHER - common));
        }

        public int today() {
            return Math.min(own, common);
        }
    }
}
