package com.bandup.modules.practice.listening.dto.response;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

public record SentenceProgressResponse(
        @Schema(description = "0 to 100") int lastScore,
        @Schema(description = "0 to 100") int bestScore,
        int tries,
        Instant practisedAt) {}
