package com.bandup.modules.monitor.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record FailureResponse(
        UUID id,
        String requestId,
        String method,
        String route,
        @Schema(types = {"string", "null"}) UUID userId,
        String kind,
        @Schema(description = "Our own lines, the innermost first") String place,
        Instant failedAt) {}
