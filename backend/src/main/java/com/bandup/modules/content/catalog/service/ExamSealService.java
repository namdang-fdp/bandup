package com.bandup.modules.content.catalog.service;

import java.util.UUID;

/**
 * Keeps answers away from whoever is taking the test as a mock exam. Every version of the test
 * counts, drafts included, because they share most questions.
 */
public interface ExamSealService {
    boolean sealed(UUID userId, UUID testId);

    /** Until the speaking part is over too: for whatever shows the whole test. */
    boolean sealedUntilSpoken(UUID userId, UUID testId);

    /** Refuses with TEST_UNDER_EXAM. */
    void check(UUID userId, UUID testId);

    void checkUntilSpoken(UUID userId, UUID testId);
}
