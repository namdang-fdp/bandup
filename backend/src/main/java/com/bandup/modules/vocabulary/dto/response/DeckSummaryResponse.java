package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckTopic;
import com.bandup.modules.vocabulary.enumType.DeckVisibility;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record DeckSummaryResponse(
        UUID id,
        String title,
        @Schema(types = {"string", "null"}) String description,
        @Schema(types = {"string", "null"}) DeckKind kind,
        @Schema(types = {"string", "null"}) DeckTopic topic,
        @Schema(description = "PUBLIC: everybody can read and copy what was approved")
                DeckVisibility visibility,
        @Schema(description = "A copy of it waits for a reviewer") boolean inReview,
        Instant createdAt,
        long itemCount,
        @Schema(description = "Cards answered right the last time, in every direction reviewed")
                long knownCount,
        @Schema(
                        types = {"string", "null"},
                        description = "The last answer to any of its cards; null before the first")
                Instant lastStudiedAt,
        @Schema(
                        types = {"string", "null"},
                        description = "The first card's term; null for an empty deck")
                String coverTerm,
        @Schema(
                        types = {"string", "null"},
                        description = "The uploaded picture. Signed; works for one hour")
                String coverUrl) {}
