package com.bandup.modules.intake.dto.response;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "USD")
public record SolveCostResponse(
        @Schema(description = "When everything goes as usual") BigDecimal expected,
        @Schema(description = "When every answer is as long as it may be") BigDecimal most,
        @Schema(description = "What may still be spent today. The work stops there")
                BigDecimal left) {}
