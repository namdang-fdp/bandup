package com.bandup.modules.practice.speaking.dto.response;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

public record RoomTicketResponse(
        @Schema(
                        description =
                                "Send it in the first frame to /ws/speaking, never in an address."
                                        + " Works once")
                String ticket,
        Instant expiresAt) {}
