package com.bandup.modules.community.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A reviewer gave a submitted article back. Authors must not learn who reviewed them, so nothing
 * here says it.
 *
 * @param id the step in the review history, the same in every copy of this event
 * @param byAuthor the author did it to an article of their own
 */
public record PostReturnedEvent(
        UUID id,
        UUID postId,
        UUID authorId,
        String title,
        String note,
        boolean byAuthor,
        Instant returnedAt) {}
