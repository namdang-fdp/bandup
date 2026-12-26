package com.bandup.modules.room.dto.response;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record CallPersonResponse(
        UUID userId,
        boolean me,
        @Schema(description = "The reader hid them, so there are no tracks") boolean hidden,
        List<CallTrackResponse> tracks) {}
