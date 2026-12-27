package com.bandup.modules.content.api;

import java.util.Set;
import java.util.UUID;

/**
 * Tells which tests a learner is taking as a mock exam. Practice implements it, so that this
 * module, which holds the answers, needs to know nothing about exams.
 */
public interface ExamWatch {
    /** From the start until the papers are handed in. */
    Set<UUID> running(UUID userId);

    /** Also those whose speaking part may still come. */
    Set<UUID> unfinished(UUID userId);
}
