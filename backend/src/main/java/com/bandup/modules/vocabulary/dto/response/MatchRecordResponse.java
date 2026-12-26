package com.bandup.modules.vocabulary.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record MatchRecordResponse(
        @Schema(description = "The best time now, whether this game set it or not") int bestMs) {}
