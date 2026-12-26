package com.bandup.modules.community.entity;

import java.time.Instant;
import java.util.UUID;

/** A public article without its text, for lists. */
public record PublishedPost(
        UUID postId,
        String slug,
        UUID authorId,
        String title,
        String excerpt,
        UUID coverImageId,
        int readingMinutes,
        Instant publishedAt,
        Instant updatedAt,
        Instant featuredAt) {}
