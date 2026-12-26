package com.bandup.modules.room.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record PublishResponse(
        @Schema(description = "The answer to the offer") String sdp,
        List<CallTrackResponse> tracks) {}
