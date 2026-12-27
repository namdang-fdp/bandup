package com.bandup.modules.monitor.dto.response;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PulseResponse(
        @Schema(description = "Codes of everything open to this person") Set<String> features,
        @Schema(types = {"object", "null"}) Notice announcement) {
    public record Notice(
            UUID id,
            String text,
            @Schema(types = {"string", "null"}) String textEn,
            @Schema(types = {"string", "null"}) Instant endsAt) {}
}
