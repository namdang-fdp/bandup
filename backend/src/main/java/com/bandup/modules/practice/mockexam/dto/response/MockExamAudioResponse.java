package com.bandup.modules.practice.mockexam.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record MockExamAudioResponse(
        UUID mediaId,
        @Schema(description = "Signed; works for one hour") String url,
        @Schema(description = "When it was started first. It goes on from there") Instant startedAt,
        Instant serverNow) {}
