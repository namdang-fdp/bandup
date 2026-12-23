package com.bandup.modules.content.review.dto.response;

import com.bandup.modules.content.review.enumType.ReviewAction;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record TestReviewResponse(
        UUID id,
        ReviewAction action,
        UUID actorId,
        @Schema(
                        types = {"string", "null"},
                        description = "Only in the history reviewers read")
                String actorName,
        @Schema(types = {"string", "null"}) String note,
        Instant createdAt) {}
