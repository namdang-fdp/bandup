package com.bandup.modules.billing.policy;

import com.bandup.modules.billing.api.BillingApi;
import com.bandup.modules.control.api.ControlApi;

import java.util.Map;
import java.util.Optional;

/** Daily limits for all free users together. They cap the bill however many accounts one makes. */
public final class FreeAiPolicy {
    private static final Map<String, String> LIMITS =
            Map.of(
                    BillingApi.WRITING_GRADING, ControlApi.FREE_WRITING_DAY,
                    BillingApi.SPEAKING_TRIAL, ControlApi.FREE_SPEAKING_DAY,
                    BillingApi.TEST_IMPORT, ControlApi.FREE_IMPORT_DAY);

    private FreeAiPolicy() {}

    /** Empty: a feature added to the free plan without a limit here is not free of limits. */
    public static Optional<String> limitOf(String feature) {
        return Optional.ofNullable(LIMITS.get(feature));
    }
}
