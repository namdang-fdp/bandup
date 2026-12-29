package com.bandup.modules.room.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What the sign over somebody's head says. */
public record AlleyPersonResponse(
        UUID userId,
        String displayName,
        boolean me,
        @Schema(
                        description =
                                "They show nothing but their name, by choice or because their page is hidden; the four below are null then")
                boolean nameOnly,
        @Schema(
                        description = "Of their public page",
                        types = {"string", "null"})
                String handle,
        @Schema(
                        description = "Days in a row",
                        types = {"integer", "null"})
                Integer streak,
        @Schema(
                        description = "BRONZE, SILVER or GOLD; null outside the league",
                        types = {"string", "null"})
                String division,
        @Schema(
                        description = "Of a running plan",
                        types = {"string", "null"})
                String planCode,
        boolean friend,
        @Schema(description = "The reader does not want to hear them") boolean muted,
        @Schema(
                        description =
                                "The reader may show more than the name. False for everybody else, and while their own page is hidden")
                boolean canChoose) {}
