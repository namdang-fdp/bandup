package com.bandup.modules.billing.policy;

import com.bandup.modules.billing.api.BillingApi;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Daily limits for all free users together. They cap the bill however many accounts one makes. */
@ConfigurationProperties("bandup.billing.free-ai")
public record FreeAiPolicy(int writingPerDay, int speakingPerDay) {
    public int perDay(String feature) {
        return switch (feature) {
            case BillingApi.WRITING_GRADING -> writingPerDay;
            case BillingApi.SPEAKING_TRIAL -> speakingPerDay;
            // A feature added to the free plan without a limit here must not be free of limits.
            default -> 0;
        };
    }
}
