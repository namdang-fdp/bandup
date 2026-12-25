package com.bandup.modules.vocabulary.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record MissingTermResponse(
        UUID id,
        UUID exerciseId,
        @Schema(description = "As the learner wrote it") String termVi,
        String suggestedEn,
        @Schema(
                        types = {"string", "null"},
                        description = "The deck that holds its card; null while it is not saved")
                UUID deckId) {}
