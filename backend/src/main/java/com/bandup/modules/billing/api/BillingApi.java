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

    /** One part of up to 4 minutes, once per account. */
    String SPEAKING_TRIAL = "AI_SPEAKING_TRIAL";

    /** One test read from files by AI, whatever the number of pages. */
    String TEST_IMPORT = "AI_TEST_IMPORT";

    FeatureAccess access(UUID userId, String feature);

    /**
     * Throws FEATURE_LOCKED, FREE_AI_NOT_CLAIMED, QUOTA_EXCEEDED or FREE_AI_SOLD_OUT when the user
     * may not. Uses of the plan go first, then those an administrator gave. A use that is never
     * committed or released comes back after 48 hours.
     */
    void hold(UUID requestId, UUID userId, String feature);

    /** The user got the result. */
    void commit(UUID requestId);

    /** Gives the use back. Does nothing after a commit. */
    void release(UUID requestId);

    /** The plan of each of them. Whoever has none is left out. */
    Map<UUID, String> plans(Collection<UUID> userIds);

    /** Everybody with a running plan. */
    Map<UUID, String> plans();

    /** Those of them who ever paid. */
    Set<UUID> buyers(Collection<UUID> userIds);
}
