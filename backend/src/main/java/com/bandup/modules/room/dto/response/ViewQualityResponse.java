package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.CallQuality;

import io.swagger.v3.oas.annotations.media.Schema;

public record ViewQualityResponse(
        @Schema(description = "What they really get") CallQuality quality) {}
