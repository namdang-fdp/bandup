package com.bandup.modules.monitor.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;

/** One kind of work on one Vietnamese day. A call of unknown cost counts at its maximum. */
public record AiUsageResponse(
        LocalDate day,
        String feature,
        String provider,
        String model,
        @Schema(description = "TOKEN, SECOND or CHARACTER") String unit,
        long calls,
        long failed,
        BigDecimal usd,
        long input,
        long output) {}
