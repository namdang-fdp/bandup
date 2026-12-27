package com.bandup.modules.intake.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PackageSummaryResponse(
        UUID id,
        String type,
        String title,
        String senderRef,
        boolean submit,
        Instant createdAt,
        int total,
        int pending,
        int rejected,
        @Schema(description = "With their sender: kept, withdrawn or given back") int drafts,
        int inReview,
        int published,
        @Schema(description = "Taken down") int archived) {}
