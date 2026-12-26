package com.bandup.modules.community.event;

import java.time.Instant;
import java.util.UUID;

/**
 * Somebody commented below an article or a test. Has no words of the comment: ask for them when
 * showing them, because they may be hidden or deleted by then.
 *
 * @param id the comment
 * @param authorId who wrote it
 * @param answeredId who wrote the comment it answers; null when it answers none
 * @param postId the article; null below a test
 * @param postAuthorId null below a test
 * @param postSlug the address of the article; null below a test
 * @param testId the version of the test it was written below; null below an article
 * @param title of the article or the test
 */
public record CommentAddedEvent(
        UUID id,
        UUID authorId,
        UUID answeredId,
        UUID postId,
        UUID postAuthorId,
        String postSlug,
        UUID testId,
        String title,
        Instant createdAt) {}
