package com.bandup.modules.community.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A public article was taken down. Authors must not learn who reviewed them, so nothing here says
 * it.
 *
 * @param id the step in the review history, the same in every copy of this event
 * @param byAuthor the author did it to an article of their own
 * @param packageId when a reviewer decided about a whole package at once; null for a single one
 */
public record PostRemovedEvent(
        UUID id,
        UUID postId,
        UUID authorId,
        String title,
        String note,
        boolean byAuthor,
        Instant removedAt,
        UUID packageId) {}
