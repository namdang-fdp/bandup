package com.bandup.modules.vocabulary.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** A part whose words I know by now. */
public record ReadingReturnResponse(
        @Schema(description = "The version I can take now") UUID testId,
        String partCode,
        @Schema(description = "The shared deck of this part") UUID deckId,
        int knownCount,
        int itemCount,
        BigDecimal rawScore,
        BigDecimal maxScore,
        Instant submittedAt) {}
