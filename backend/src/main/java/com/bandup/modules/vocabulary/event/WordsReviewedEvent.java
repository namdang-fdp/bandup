package com.bandup.modules.vocabulary.event;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Answers that were just counted, in the order they were given. Published once per request; an
 * answer that is sent again is not in it. A listener may get the same event twice, so it remembers
 * the {@code id}.
 */
public record WordsReviewedEvent(UUID id, UUID userId, List<Answer> answers) {
    /**
     * What was typed stays in the review log. {@code answeredAt} may lie days back, as screens send
     * answers later; a null {@code durationMs} is unknown.
     */
    public record Answer(
            UUID answerId,
            UUID itemId,
            String direction,
            String activity,
            boolean correct,
            Integer durationMs,
            Instant answeredAt) {}
}
