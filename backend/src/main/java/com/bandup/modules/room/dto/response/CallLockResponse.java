package com.bandup.modules.room.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Somebody an administrator keeps out of calls. */
public record CallLockResponse(
        UUID userId,
        @Schema(types = {"string", "null"}) String displayName,
        @Schema(types = {"string", "null"}) String lockedByName,
        Instant createdAt) {}
