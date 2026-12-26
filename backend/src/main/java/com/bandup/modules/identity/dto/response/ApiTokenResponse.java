package com.bandup.modules.identity.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ApiTokenResponse(
        UUID id,
        String name,
        boolean bulk,
        Instant createdAt,
        Instant expiresAt,
        @Schema(types = {"string", "null"}) Instant lastUsedAt) {}
