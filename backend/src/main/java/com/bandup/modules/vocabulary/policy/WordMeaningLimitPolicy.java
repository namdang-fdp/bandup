package com.bandup.modules.vocabulary.policy;

import com.bandup.modules.vocabulary.policy.DailyLimitPolicy.Day;

import java.time.Instant;
import java.time.ZoneId;

/** How many saved words AI explains. The day is Vietnam's for everybody. */
public final class WordMeaningLimitPolicy {
    public static final int PER_ATTEMPT = 30;
    private static final int PER_LEARNER = 60;

    /** Caps the bill however many accounts one makes. */
    private static final int ALL_TOGETHER = 1500;

    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

    private WordMeaningLimitPolicy() {}

    public static Instant dayStart(Instant now) {
        return Day.at(now, VIETNAM).start();
    }

    /** How many words of one attempt may still be asked today. */
    public static int left(long own, long common) {
        long left = Math.min(PER_LEARNER - own, ALL_TOGETHER - common);
        return (int) Math.clamp(left, 0, PER_ATTEMPT);
    }
}
