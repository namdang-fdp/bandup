package com.bandup.modules.vocabulary.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record DeckSummaryResponse(
        UUID id,
        String title,
        @Schema(types = {"string", "null"}) String description,
        Instant createdAt,
        long itemCount) {}
