package com.bandup.modules.monitor.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record FailedJobResponse(
        UUID id, String name, @Schema(types = {"string", "null"}) String error, Instant failedAt) {}
