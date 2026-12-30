package com.bandup.modules.town.policy;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/** One visit for each person and Vietnamese day, and what all visits of a day cost together. */
public final class VisitPolicy {
    /** The table allows no more. */
    public static final int LINES = 12;

    /** At most 15 seconds of 16 kHz, 16-bit, mono PCM. */
    public static final int AUDIO_BYTES = 15 * 32_000;

    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /** How the features of ai-service that count against TOM_DAY_USD begin. */
    private static final String FEATURES = "town-";

    private VisitPolicy() {}

    public static LocalDate day(Instant now) {
        return LocalDate.ofInstant(now, ZONE);
    }

    public static Instant start(LocalDate day) {
        return day.atStartOfDay(ZONE).toInstant();
    }

    public static boolean counts(String feature) {
        return feature.startsWith(FEATURES);
    }
}
