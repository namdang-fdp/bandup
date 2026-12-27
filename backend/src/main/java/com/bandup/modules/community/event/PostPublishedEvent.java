package com.bandup.modules.community.event;

import java.time.Instant;
import java.util.UUID;

/**
 * A version of an article became public. Authors must not learn who reviewed them, so nothing here
 * says it.
 *
 * @param id the step in the review history, the same in every copy of this event
 * @param slug its address at that time; older addresses keep working
 * @param byAuthor the author did it to an article of their own
 * @param packageId when a reviewer decided about a whole package at once; null for a single one
 */
public record PostPublishedEvent(
        UUID id,
        UUID postId,
        UUID authorId,
        String title,
        String slug,
        boolean byAuthor,
        Instant publishedAt,
        UUID packageId) {}
