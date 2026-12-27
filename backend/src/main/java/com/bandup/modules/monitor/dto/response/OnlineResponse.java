package com.bandup.modules.monitor.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Who had the site open within the last five minutes. */
public record OnlineResponse(
        int online,
        @Schema(description = "Different people today, in Vietnam") long today,
        @Schema(description = "In the last 7 days, today included") long week,
        @Schema(description = "In the last 30 days, today included") long month,
        @Schema(description = "At most 100, the latest first") List<Someone> people) {
    public record Someone(
            UUID userId,
            String name,
            String page,
            @Schema(description = "When they opened this page") Instant since,
            Instant seenAt) {}
}
