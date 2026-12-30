package com.bandup.modules.town.dto.response;

import com.bandup.modules.town.enumType.TomAbsence;

import io.swagger.v3.oas.annotations.media.Schema;

public record TomVisitResponse(
        @Schema(
                        description = "Why Tom does not talk now. Null: he does",
                        types = {"string", "null"})
                TomAbsence absence,
        @Schema(description = "Of the visit of today") int linesLeft) {}
