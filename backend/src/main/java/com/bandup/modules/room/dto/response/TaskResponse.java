package com.bandup.modules.room.dto.response;

import java.time.LocalDate;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record TaskResponse(
        UUID id,
        String title,
        LocalDate day,
        boolean done,
        @Schema(
                        description = "The room that sees it",
                        types = {"string", "null"})
                UUID roomId) {}
