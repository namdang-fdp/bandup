package com.bandup.modules.intake.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ReviewPackageSummaryResponse(
        UUID id,
        String type,
        String title,
        PackageResponse.Source source,
        @Schema(types = {"string", "null"}) String senderName,
        Instant createdAt,
        int total,
        @Schema(description = "The machine is not done with them") int pending,
        @Schema(description = "In review, and the machine noticed nothing") int passed,
        @Schema(description = "In review, and somebody has to look") int needsReview,
        int rejected,
        int published) {}
