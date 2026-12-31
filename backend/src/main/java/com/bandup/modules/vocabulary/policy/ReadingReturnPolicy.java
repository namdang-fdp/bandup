package com.bandup.modules.vocabulary.policy;

import com.bandup.modules.practice.api.dto.LatestPart;

import java.time.Duration;
import java.time.Instant;

/** When it is worth reading a passage once more. */
public final class ReadingReturnPolicy {
    /** Sooner, the learner still remembers the answers. */
    private static final Duration REST = Duration.ofDays(7);

    private static final int KNOWN_PERCENT = 80;

    private ReadingReturnPolicy() {}

    public static boolean ripe(LatestPart last, Instant now) {
        return last.openTestId() != null
                && !last.again()
                && last.rawScore() != null
                && last.rawScore().compareTo(last.maxScore()) < 0
                && !last.submittedAt().isAfter(now.minus(REST));
    }

    public static boolean known(int known, int words) {
        return words > 0 && known * 100 >= words * KNOWN_PERCENT;
    }
}
