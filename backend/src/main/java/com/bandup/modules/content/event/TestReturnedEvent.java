package com.bandup.modules.content.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A reviewer gave a submitted test back. Authors must not learn who reviewed them, so nothing here
 * says it.
 *
 * @param id the step in the review history, the same in every copy of this event
 * @param byAuthor the author did it to a test of their own
 * @param packageId when a reviewer decided about a whole package at once; null for a single test,
 *     and in events that were stored before packages existed
 */
public record TestReturnedEvent(
        UUID id,
        UUID testId,
        UUID authorId,
        String title,
        String note,
        boolean byAuthor,
        Instant returnedAt,
        UUID packageId) {}
