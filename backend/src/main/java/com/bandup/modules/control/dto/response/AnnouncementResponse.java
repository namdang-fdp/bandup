package com.bandup.modules.control.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Shown to everybody who is signed in. Without an English text the Vietnamese one stands in. */
public record AnnouncementResponse(
        UUID id,
        String text,
        @Schema(types = {"string", "null"}) String textEn,
        @Schema(
                        types = {"string", "null"},
                        format = "date-time")
                Instant endsAt) {}
