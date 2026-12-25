package com.bandup.modules.billing.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record UserPlanResponse(
        UUID userId,
        @Schema(example = "PRO") String planCode,
        String planName,
        @Schema(
                        types = {"string", "null"},
                        description = "Null on the free plan and on a lifetime plan")
                Instant endsAt) {}
