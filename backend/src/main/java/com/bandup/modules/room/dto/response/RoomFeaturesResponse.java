package com.bandup.modules.room.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

/** Whether the web shows rooms and the call button at all. */
public record RoomFeaturesResponse(
        boolean rooms,
        boolean calls,
        @Schema(description = "Whether other people walk in the alley") boolean alley,
        @Schema(
                        description =
                                "Whether the reader is reminded of a study time within a day, so an open page should listen")
                boolean reminded) {}
