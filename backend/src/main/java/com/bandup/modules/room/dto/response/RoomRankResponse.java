package com.bandup.modules.room.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record RoomRankResponse(
        UUID userId,
        String displayName,
        boolean me,
        @Schema(description = "Focus in this room since Monday, Vietnam time") long seconds) {}
