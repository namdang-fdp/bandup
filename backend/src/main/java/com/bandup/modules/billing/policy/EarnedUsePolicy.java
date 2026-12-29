package com.bandup.modules.billing.policy;

import com.bandup.modules.billing.api.BillingApi;

/** How many uses a learner may earn by studying. */
public final class EarnedUsePolicy {
    private static final int PASSES_KEPT = 3;

    private EarnedUsePolicy() {}

    /**
     * @param left what the learner earned before and has not used
     */
    public static boolean mayKeep(String feature, long left, int more) {
        return !feature.equals(BillingApi.SPEAKING_FAST_PASS) || left + more <= PASSES_KEPT;
    }
}
