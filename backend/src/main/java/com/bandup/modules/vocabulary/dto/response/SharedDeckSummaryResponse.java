package com.bandup.modules.vocabulary.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What everybody may see of a deck: neither who made it nor their progress. */
public record SharedDeckSummaryResponse(
        UUID id,
        String title,
        @Schema(types = {"string", "null"}) String description,
        long itemCount,
        @Schema(
                        types = {"string", "null"},
                        description = "The first card's term; null for an empty deck")
                String coverTerm,
        @Schema(
                        types = {"string", "null"},
                        description = "The uploaded picture. Signed; works for one hour")
                String coverUrl) {}
