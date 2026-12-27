package com.bandup.modules.content.catalog.service;

import com.bandup.modules.content.catalog.dto.response.PreviousTestResponse;
import com.bandup.modules.content.catalog.entity.ExamTest;

import java.util.UUID;

/**
 * Remembers the last two submissions of a test. All but {@link #previous} run inside the
 * transaction that holds the lock of the test; files nobody uses any more go after its commit.
 */
public interface TestSnapshotService {
    /** Keeps the test as it is now, and the submission before it. */
    void take(ExamTest test);

    /**
     * Forgets a submission its author took back, unless it is the only one. Nobody decided about
     * it, so the next one must be compared with the one a reviewer returned.
     */
    void discardWithdrawn(UUID testId);

    /** Forgets every submission. */
    void clear(UUID testId);

    /** What a reviewer compares a submitted test with. NOT_FOUND for a draft. */
    PreviousTestResponse previous(UUID actorId, UUID testId);
}
