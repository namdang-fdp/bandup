package com.bandup.modules.content.importing.service;

import java.util.UUID;

/**
 * What imports by AI and generated tests share: one budget a day for everybody, and one piece of
 * work at a time for each person. Name the features of ai-service {@code test-import-…} or {@code
 * test-generation-…}, or their costs do not count.
 */
public interface AiWorkService {
    /**
     * Throws AI_BUDGET_SPENT, or AI_WORK_UNAVAILABLE when the costs of today cannot be read. Call
     * it outside a transaction, for administrators too.
     */
    void requireBudget();

    /**
     * Throws AI_WORK_RUNNING when the user has work running. Call it in the transaction that stores
     * the work.
     */
    void start(UUID userId, UUID jobId);

    /** Call it in the transaction that ends the work. */
    void end(UUID jobId);
}
