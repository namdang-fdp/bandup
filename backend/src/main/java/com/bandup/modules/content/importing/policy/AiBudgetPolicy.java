package com.bandup.modules.content.importing.policy;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

/** What imports and generations of everybody together may cost on one day in Vietnam. */
@ConfigurationProperties("bandup.content.ai-budget")
public record AiBudgetPolicy(BigDecimal usdPerDay) {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    /** How the features of ai-service that count are called. */
    private static final List<String> FEATURES = List.of("test-import-", "test-generation-");

    public static Instant startOfDay(Instant now) {
        return LocalDate.ofInstant(now, ZONE).atStartOfDay(ZONE).toInstant();
    }

    public static boolean counts(String feature) {
        return FEATURES.stream().anyMatch(feature::startsWith);
    }

    public boolean spent(BigDecimal usd) {
        return usd.compareTo(usdPerDay) >= 0;
    }
}
