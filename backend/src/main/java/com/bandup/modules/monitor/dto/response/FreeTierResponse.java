package com.bandup.modules.monitor.dto.response;

import java.math.BigDecimal;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;

/** What this month used of the free parts, and of the paid part of Azure Speech. */
public record FreeTierResponse(
        @Schema(description = "First day, in UTC like the provider's bill") LocalDate callMonth,
        long callBytes,
        long callVideoCap,
        long callAudioCap,
        @Schema(
                        description = "Null while the ledger does not answer",
                        types = {"integer", "null"})
                Long speechSeconds,
        long speechSecondsFree,
        @Schema(
                        description =
                                "What the paid Azure Speech key cost. Null while the ledger does not answer",
                        types = {"number", "null"})
                BigDecimal speechPaidUsd,
        BigDecimal speechPaidCapUsd) {}
