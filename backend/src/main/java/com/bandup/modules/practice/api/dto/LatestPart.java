package com.bandup.modules.practice.api.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * The last time a learner handed in one part of a test, whichever version it was.
 *
 * @param testId the version that was taken
 * @param openTestId the version learners can take now; null when there is none
 * @param rawScore null for what is not marked right or wrong, like {@code maxScore}
 * @param again the learner is taking this part once more right now
 */
public record LatestPart(
        UUID attemptId,
        UUID testId,
        UUID openTestId,
        String partCode,
        BigDecimal rawScore,
        BigDecimal maxScore,
        Instant submittedAt,
        boolean again) {}
