package com.bandup.modules.monitor.dto.response;

import com.bandup.modules.monitor.enumType.AlertKind;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AlertResponse(
        UUID id,
        AlertKind kind,
        String subject,
        @Schema(types = {"string", "null"}) String detail,
        Instant openedAt,
        @Schema(
                        description = "Null while it goes on",
                        types = {"string", "null"})
                Instant closedAt,
        @Schema(description = "Whether Discord took it") boolean told) {}
