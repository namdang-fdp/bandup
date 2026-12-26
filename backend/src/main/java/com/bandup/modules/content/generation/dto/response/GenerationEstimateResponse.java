package com.bandup.modules.content.generation.dto.response;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;

/** A guess from the prices in the ledger, not a bill. */
public record GenerationEstimateResponse(
        @Schema(description = "USD when the first version is good") BigDecimal expected,
        @Schema(description = "USD when every try is needed and as long as allowed")
                BigDecimal most) {}
