package com.bandup.modules.intake.dto.response;

import tools.jackson.databind.JsonNode;

import io.swagger.v3.oas.annotations.media.Schema;

public record IntakeTypeDetailResponse(
        String code,
        @Schema(description = "JSON Schema of the data of one item", implementation = Object.class)
                JsonNode schema,
        @Schema(description = "The data of one correct item", implementation = Object.class)
                JsonNode example) {}
