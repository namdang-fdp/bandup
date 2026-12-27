package com.bandup.modules.control.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AdminActionResponse(
        UUID id,
        UUID actorId,
        String action,
        @Schema(
                        types = {"string", "null"},
                        format = "uuid")
                UUID targetId,
        @Schema(types = {"string", "null"}) String detail,
        Instant createdAt) {}
