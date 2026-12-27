package com.bandup.modules.content.policy;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * Which costs count against the limits of one day in Vietnam: AI_DAY_USD for imports and
 * generations of everybody together, AI_DAY_PACKAGES_USD for the part packages may take, so that a
 * large one leaves something for the others.
 */
public final class AiBudgetPolicy {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /** Solving again what came in packages, which has a smaller limit inside the common one. */
    private static final String PACKAGES = "test-intake-";

    /** How the features of ai-service that count are called. */
    private static final List<String> FEATURES =
            List.of("test-import-", "test-generation-", PACKAGES);

    private AiBudgetPolicy() {}

    public static Instant startOfDay(Instant now) {
        return LocalDate.ofInstant(now, ZONE).atStartOfDay(ZONE).toInstant();
    }

    public static boolean counts(String feature) {
        return FEATURES.stream().anyMatch(feature::startsWith);
    }

    public static boolean ofPackages(String feature) {
        return feature.startsWith(PACKAGES);
    }
}
