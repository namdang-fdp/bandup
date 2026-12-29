package com.bandup.modules.practice.attempt.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** The last time the learner handed in a part. */
public record AttemptPartResponse(
        @Schema(description = "The version open now, whichever version was taken") UUID testId,
        String partCode,
        @Schema(
                        types = {"number", "null"},
                        description = "Null for writing and speaking")
                BigDecimal rawScore,
        @Schema(types = {"number", "null"}) BigDecimal maxScore,
        Instant submittedAt) {}
