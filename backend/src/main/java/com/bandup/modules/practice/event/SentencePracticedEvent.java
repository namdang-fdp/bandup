package com.bandup.modules.practice.event;

import java.time.Instant;
import java.util.UUID;

/**
 * One try at one sentence of a clip, every try counts. The mode is DICTATION or SHADOWING; a null
 * {@code durationMs} is unknown. A listener may get the same event twice, so it remembers the
 * {@code id}.
 */
public record SentencePracticedEvent(
        UUID id,
        UUID userId,
        UUID clipId,
        int sentence,
        String mode,
        Integer durationMs,
        Instant practicedAt) {}
