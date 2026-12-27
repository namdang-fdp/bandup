package com.bandup.modules.billing.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record GivenUsesResponse(
        UUID id,
        String feature,
        int granted,
        int used,
        @Schema(types = {"string", "null"}) Instant endsAt,
        @Schema(types = {"string", "null"}) String note,
        Instant createdAt) {}
