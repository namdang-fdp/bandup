package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.CallMode;

import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;

/** What calls sent this month, against the two caps. All numbers are bytes. */
public record CallBudgetResponse(
        @Schema(description = "First day, UTC like the provider's bill") LocalDate month,
        CallMode mode,
        @Schema(description = "Counted here from who watched what") long estimated,
        @Schema(
                        description = "Counted by the provider, null when it cannot be asked",
                        types = {"integer", "null"})
                Long measured,
        @Schema(description = "From here on calls carry no pictures") long videoCap,
        @Schema(description = "From here on there are no calls") long audioCap) {}
