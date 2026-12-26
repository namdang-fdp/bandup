package com.bandup.modules.content.policy;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/**
 * What imports and generations of everybody together may cost on one day in Vietnam, and how much
 * of it packages may take, so that a large one leaves something for the others.
 */
@ConfigurationProperties("bandup.content.ai-budget")
public record AiBudgetPolicy(BigDecimal usdPerDay, BigDecimal packagesUsdPerDay) {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /** Solving again what came in packages, which has a smaller limit inside the common one. */
    private static final String PACKAGES = "test-intake-";

    /** How the features of ai-service that count are called. */
    private static final List<String> FEATURES =
            List.of("test-import-", "test-generation-", PACKAGES);

    public static Instant startOfDay(Instant now) {
        return LocalDate.ofInstant(now, ZONE).atStartOfDay(ZONE).toInstant();
    }

    public static boolean counts(String feature) {
        return FEATURES.stream().anyMatch(feature::startsWith);
    }

    public static boolean ofPackages(String feature) {
        return feature.startsWith(PACKAGES);
    }

    public boolean spent(BigDecimal usd) {
        return usd.compareTo(usdPerDay) >= 0;
    }
}
