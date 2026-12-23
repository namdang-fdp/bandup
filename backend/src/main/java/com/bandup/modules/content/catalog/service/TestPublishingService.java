package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;

import java.util.UUID;

/** Callers check permissions: content:review to revise, content:publish to publish. */
public interface TestPublishingService {
    /**
     * Makes a complete draft visible to learners and immutable. A new version archives the one it
     * came from. It has no route: the review workflow calls it.
     */
    void publish(UUID testId);

    /** Copies a published test into a new draft. */
    TestDraftResponse createRevision(UUID actorId, UUID testId);
}
