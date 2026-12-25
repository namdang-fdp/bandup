package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;

import java.util.UUID;

/**
 * Callers check permissions: content:write to revise your own, content:review to revise any test,
 * content:publish to publish. {@code limited} is explained in {@link TestDraftService}.
 */
public interface TestPublishingService {
    /** The author hands in a complete draft; from now on it cannot change. */
    void submit(UUID actorId, UUID testId);

    /** The author takes a test in review back, to change it. */
    void withdraw(UUID actorId, UUID testId);

    /**
     * Gives a test in review back to its author. TEST_WITHDRAWN when the author was faster, here
     * and in {@link #publish}.
     */
    ExamTest returnToDraft(UUID testId);

    /**
     * Makes a test in review visible to learners. Its author gets OWN_TEST unless {@code
     * ownAllowed}. A new version archives the one it came from.
     */
    ExamTest publish(UUID actorId, UUID testId, boolean ownAllowed);

    /** Takes a published test out of the catalog. Attempts can still read it. */
    ExamTest archive(UUID testId);

    /** Copies the caller's own published test into a new draft. */
    TestDraftResponse createRevision(UUID actorId, boolean limited, UUID testId);

    /** Copies any published test into a new draft of the caller. */
    TestDraftResponse reviseAny(UUID actorId, boolean limited, UUID testId);
}
