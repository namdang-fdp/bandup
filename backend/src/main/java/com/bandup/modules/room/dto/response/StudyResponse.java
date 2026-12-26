package com.bandup.modules.room.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** How the learner is doing right now. */
public record StudyResponse(
        @Schema(description = "The own clock for studying without a room") TimerResponse timer,
        @Schema(
                        description = "Null when not studying",
                        types = {"object", "null"})
                Session session,
        @Schema(description = "Focus of the learner's own day so far") long todaySeconds,
        @Schema(description = "The server's clock") Instant now) {
    /**
     * @param focusing whether seconds are being added at this moment
     */
    @Schema(name = "StudySessionResponse")
    public record Session(
            @Schema(
                            description = "Null when alone",
                            types = {"string", "null"})
                    UUID roomId,
            Instant startedAt,
            boolean focusing,
            @Schema(description = "When it ends unless somebody touches the page")
                    Instant idleAt) {}
}
