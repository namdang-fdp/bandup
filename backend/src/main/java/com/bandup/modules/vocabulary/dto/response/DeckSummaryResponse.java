package com.bandup.modules.vocabulary.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record DeckSummaryResponse(
        UUID id,
        String title,
        @Schema(types = {"string", "null"}) String description,
        Instant createdAt,
        long itemCount,
        @Schema(description = "Cards answered right the last time, in every direction reviewed")
                long knownCount,
        @Schema(
                        types = {"string", "null"},
                        description = "The first card's term; null for an empty deck")
                String coverTerm) {}
