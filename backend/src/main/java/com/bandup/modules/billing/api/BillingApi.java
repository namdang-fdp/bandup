package com.bandup.modules.billing.api;

import com.bandup.modules.billing.api.dto.FeatureAccess;

import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Who may use the paid AI features. Hold a use before calling AI, then commit it with the result or
 * release it after a failure. The caller chooses the request id, one per piece of work, and may
 * repeat every call with it.
 */
public interface BillingApi {
    String WRITING_GRADING = "AI_WRITING_GRADING";

    /** One session of up to 15 minutes. The caller ends it in time. */
    String SPEAKING_LIVE = "AI_SPEAKING_LIVE";

    /** One part of up to 4 minutes, for the free plan. It never renews. */
    String SPEAKING_TRIAL = "AI_SPEAKING_TRIAL";

    /** One test read from files by AI, whatever the number of pages. */
    String TEST_IMPORT = "AI_TEST_IMPORT";

    /** Goes ahead in the queue of the speaking room, once. */
    String SPEAKING_FAST_PASS = "SPEAKING_FAST_PASS";

    FeatureAccess access(UUID userId, String feature);

    /**
     * Throws FEATURE_LOCKED, FREE_AI_NOT_CLAIMED, QUOTA_EXCEEDED or FREE_AI_SOLD_OUT when the user
     * may not. Uses of the plan go first, then those that were given or earned. A use that is never
     * committed or released comes back after 48 hours.
     */
    void hold(UUID requestId, UUID userId, String feature);

    /** The user got the result. */
    void commit(UUID requestId);

    /** Gives the use back. Does nothing after a commit. */
    void release(UUID requestId);

    /**
     * Gives uses that the user earned. Calls for one user must not run at the same time. Speaking
     * trials only go to users of the free plan who have claimed its AI uses.
     *
     * @param source what they were earned with. The same one gives nothing a second time
     * @return false when it was given before, or when the user has as many as anybody may keep
     */
    boolean grant(UUID userId, String feature, int uses, String source);

    /** Whether one more use for this would be given now. */
    boolean mayEarn(UUID userId, String feature, String source);

    /** The plan of each of them. Whoever has none is left out. */
    Map<UUID, String> plans(Collection<UUID> userIds);

    /** Everybody with a running plan. */
    Map<UUID, String> plans();

    /** Those of them who ever paid. */
    Set<UUID> buyers(Collection<UUID> userIds);
}
