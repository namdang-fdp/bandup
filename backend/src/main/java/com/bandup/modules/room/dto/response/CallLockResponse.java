package com.bandup.modules.room.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Somebody kept out of calls, or silent in the alley after reports. */
public record CallLockResponse(
        UUID userId,
        @Schema(types = {"string", "null"}) String displayName,
        @Schema(types = {"string", "null"}) String lockedByName,
        @Schema(
                        description =
                                "Set by reports: only the microphone and the chat of the alley are gone")
                boolean automatic,
        Instant createdAt) {}
