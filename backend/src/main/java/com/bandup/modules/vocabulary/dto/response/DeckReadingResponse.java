package com.bandup.modules.vocabulary.dto.response;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** The part of a test whose words a deck has. */
public record DeckReadingResponse(
        @Schema(
                        types = {"string", "null"},
                        description = "The version I can take now. Null when the test is closed")
                UUID testId,
        @Schema(
                        types = {"string", "null"},
                        description = "The part in that version")
                UUID sectionId,
        String partCode,
        @Schema(
                        types = {"object", "null"},
                        description = "The last time I handed in this part, on any version")
                Submission last) {
    @Schema(name = "LastSubmission")
    public record Submission(
            UUID attemptId,
            @Schema(types = {"number", "null"}) BigDecimal rawScore,
            @Schema(types = {"number", "null"}) BigDecimal maxScore,
            Instant submittedAt) {}
}
