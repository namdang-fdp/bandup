package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.DeckFlagReason;
import com.bandup.modules.vocabulary.enumType.SubmissionStatus;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** One open report for reviewers. Who sent it is nobody's business here. */
public record DeckFlagResponse(
        UUID id,
        UUID deckId,
        String deckTitle,
        SubmissionStatus deckStatus,
        @Schema(description = "You made the deck") boolean own,
        DeckFlagReason reason,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "Plain text of a learner. Null on a deck of your own, unless you are an administrator")
                String note,
        @Schema(
                        types = {"string", "null"},
                        description = "The package the deck came in")
                UUID packageId,
        @Schema(types = {"string", "null"}) String packageTitle,
        Instant createdAt) {}
