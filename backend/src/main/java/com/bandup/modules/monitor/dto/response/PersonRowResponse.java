package com.bandup.modules.monitor.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PersonRowResponse(
        UUID id,
        String name,
        @Schema(
                        description = "Null while the auth service does not answer",
                        types = {"string", "null"})
                String email,
        String status,
        List<String> roles,
        Instant joinedAt,
        @Schema(
                        description = "Null without a running plan",
                        types = {"string", "null"})
                String planCode,
        @Schema(
                        description = "Null when not seen within 90 days",
                        types = {"string", "null"})
                Instant seenAt,
        @Schema(description = "Time on the site within 90 days") long seconds) {}
