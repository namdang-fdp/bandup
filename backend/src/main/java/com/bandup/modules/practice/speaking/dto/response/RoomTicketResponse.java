package com.bandup.modules.practice.speaking.dto.response;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

public record RoomTicketResponse(
        @Schema(
                        description =
                                "Send it in the first frame to the socket at path, never in an address."
                                        + " Works once")
                String ticket,
        @Schema(description = "Where the room is", example = "/ws/speaking/a") String path,
        Instant expiresAt) {}
