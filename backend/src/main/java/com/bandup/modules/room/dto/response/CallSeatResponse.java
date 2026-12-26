package com.bandup.modules.room.dto.response;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record CallSeatResponse(
        UUID id,
        @Schema(description = "The seat is empty this long after the last sign of the page")
                long silenceSeconds,
        List<IceServer> iceServers) {
    @Schema(name = "IceServerResponse")
    public record IceServer(
            List<String> urls,
            @Schema(types = {"string", "null"}) String username,
            @Schema(types = {"string", "null"}) String credential) {}
}
