package com.bandup.modules.billing.dto.response;

import com.bandup.modules.billing.api.dto.FeatureAccess;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record MyPlanResponse(
        @Schema(example = "PRO") String planCode,
        String planName,
        @Schema(
                        types = {"string", "null"},
                        description = "Null on the free plan")
                Instant startsAt,
        @Schema(
                        types = {"string", "null"},
                        description = "Null on the free plan and on a lifetime plan")
                Instant endsAt,
        List<FeatureAccess> features) {}
