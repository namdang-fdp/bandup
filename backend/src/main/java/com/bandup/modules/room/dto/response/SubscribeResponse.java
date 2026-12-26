package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.CallQuality;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SubscribeResponse(
        @Schema(
                        description = "An offer the browser has to answer, or null",
                        types = {"string", "null"})
                String sdp,
        @Schema(description = "Without those that cannot be had right now") List<View> views) {
    @Schema(name = "CallViewResponse")
    public record View(UUID id, UUID trackId, String mid, CallQuality quality) {}
}
