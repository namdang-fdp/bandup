package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.review.enumType.ReviewAction;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/** The newest step of a test's review. */
public record LastReviewResponse(
        ReviewAction action, @Schema(types = {"string", "null"}) String note, Instant createdAt) {}
