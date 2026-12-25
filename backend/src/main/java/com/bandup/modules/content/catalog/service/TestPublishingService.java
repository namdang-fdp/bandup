package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;

import java.util.UUID;

/**
 * Callers check permissions: content:write to revise your own, content:review to revise any test,
 * content:publish to publish. {@code limited} is explained in {@link TestDraftService}.
 */
public interface TestPublishingService {
    /** The author hands in a complete draft; from now on it cannot change. */
    void submit(UUID actorId, UUID testId);

    /** Gives a test in review back to its author. */
    void returnToDraft(UUID testId);

    /**
     * Makes a test in review visible to learners. Its author gets OWN_TEST. A new version archives
     * the one it came from.
     */
    void publish(UUID actorId, UUID testId);

    /** Takes a published test out of the catalog. Attempts can still read it. */
    void archive(UUID testId);

    /** Copies the caller's own published test into a new draft. */
    TestDraftResponse createRevision(UUID actorId, boolean limited, UUID testId);

    /** Copies any published test into a new draft of the caller. */
    TestDraftResponse reviseAny(UUID actorId, boolean limited, UUID testId);
}
