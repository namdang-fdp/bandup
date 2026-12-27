package com.bandup.modules.monitor.dto.response;

import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;

/** What this month used of the free parts. */
public record FreeTierResponse(
        @Schema(description = "First day, in UTC like the provider's bill") LocalDate callMonth,
        long callBytes,
        long callVideoCap,
        long callAudioCap,
        @Schema(
                        description = "Null while the ledger does not answer",
                        types = {"integer", "null"})
                Long speechSeconds,
        long speechSecondsFree) {}
