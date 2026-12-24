package com.bandup.modules.billing.dto.request;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

public record GrantPlanRequest(
        @NotBlank @Schema(example = "PRO_LIFETIME") String planCode,
        @Future
                @Schema(
                        types = {"string", "null"},
                        description = "Required for a monthly plan, absent for PRO_LIFETIME")
                Instant endsAt) {}
