package com.bandup.modules.practice.api.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * What a learner did in one attempt. Until it is submitted, {@code submittedAt} is null and there
 * are no scores or marks.
 *
 * @param scores finished skills only; writing appears once all its essays are graded
 */
public record AttemptReport(
        UUID id,
        UUID userId,
        UUID testId,
        String examCode,
        String mode,
        Instant startedAt,
        Instant submittedAt,
        List<Section> sections,
        List<Score> scores) {
    public record Section(UUID id, String skill, String partCode, List<Question> questions) {}

    /** {@code correct} and {@code points} are null for what is not marked right or wrong. */
    public record Question(UUID id, boolean answered, Boolean correct, BigDecimal points) {}

    /**
     * {@code scaledScore} is null unless every part of the skill, or a placement test, was taken.
     */
    public record Score(
            String skill, BigDecimal rawScore, BigDecimal maxScore, BigDecimal scaledScore) {}
}
