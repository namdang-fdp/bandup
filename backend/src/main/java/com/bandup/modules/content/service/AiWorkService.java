package com.bandup.modules.content.service;

import java.math.BigDecimal;
import java.util.UUID;

/**
 * What imports by AI and generated tests share, and AI that checks packages: one budget a day for
 * everybody, and one piece of work at a time for each person. AiBudgetPolicy knows how ai-service
 * calls their features; the costs of any other name do not count.
 */
public interface AiWorkService {
    /**
     * What can be refused before anything is stored. Throws AI_BUDGET_SPENT, AI_WORK_RUNNING, or
     * AI_WORK_UNAVAILABLE when the costs of today cannot be read. Call it outside a transaction,
     * for administrators too.
     */
    void requireReady(UUID userId, String feature);

    /**
     * USD that AI may still cost today for packages, never below zero. Throws AI_WORK_UNAVAILABLE
     * when the costs of today cannot be read.
     */
    BigDecimal leftForPackages();

    /**
     * Throws AI_WORK_RUNNING when the user has work running. Call it in the transaction that stores
     * the work.
     */
    void start(UUID userId, UUID jobId);

    /** Call it in the transaction that ends the work. */
    void end(UUID jobId);
}
