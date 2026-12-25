package com.bandup.modules.content.api.dto;

import java.time.Instant;
import java.util.UUID;

/**
 * One recording and what is said in it. {@code source} is VSTEP, IELTS or LESSON. A clip of a test
 * has {@code testTitle} and {@code partCode}; a lesson has {@code topic}, {@code level}, {@code
 * sourceName} and {@code sourceUrl}. The others are null.
 */
public record ListeningClip(
        UUID id,
        String source,
        String title,
        String testTitle,
        String partCode,
        String topic,
        String level,
        String sourceName,
        String sourceUrl,
        String mediaKind,
        boolean burnedInCaptions,
        Instant publishedAt,
        String transcript) {}
