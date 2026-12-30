package com.bandup.modules.town.dto.response;

import com.bandup.modules.town.enumType.TomDrink;

import io.swagger.v3.oas.annotations.media.Schema;

public record TomTurnResponse(
        @Schema(description = "What was said. Empty when nobody was heard; that counts as no line")
                String heard,
        @Schema(description = "What Tom says, at most 200 characters") String say,
        @Schema(description = "Whether it answers what he asked") boolean answered,
        @Schema(
                        description = "The drink that was recommended to him",
                        types = {"string", "null"})
                TomDrink suggested,
        int linesLeft) {}
