package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.DeckReviewAction;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "One step on a deck's way into the library")
public record DeckReviewResponse(
        UUID id,
        DeckReviewAction action,
        @Schema(
                        types = {"string", "null"},
                        description = "Only in the history reviewers read")
                String actorName,
        @Schema(types = {"string", "null"}) String note,
        Instant createdAt) {}
