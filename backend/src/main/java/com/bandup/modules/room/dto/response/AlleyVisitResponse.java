package com.bandup.modules.room.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Where the learner is now. */
public record AlleyVisitResponse(
        @Schema(description = "The alley; its topic is alley:{id}, and chat and calls take it too")
                UUID id,
        @Schema(description = "This page. A page that enters later takes the learner over")
                UUID visitId,
        @Schema(description = "The learner, whom frames about people name as well") UUID userId,
        @Schema(description = "How many people fit in") int limit,
        @Schema(description = "Whether people can hear each other") boolean calls,
        @Schema(
                        description =
                                "Several people reported the learner: no microphone and no chat here until an administrator has looked")
                boolean locked) {}
