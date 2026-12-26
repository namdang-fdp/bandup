package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.PlanRepeat;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record StudyPlanResponse(
        UUID id,
        String title,
        @Schema(description = "The one that runs or comes next; the last one stays for a week")
                Instant startsAt,
        Instant endsAt,
        int minutes,
        PlanRepeat repeats,
        @Schema(types = {"object", "null"}) PlannedTest test,
        @Schema(description = "Whether the reader hears of it before it starts") boolean reminding,
        @Schema(
                        description =
                                "From when on an attempt counts for the board that is open now. Null before the first.",
                        types = {"string", "null"})
                Instant boardSince) {
    public record PlannedTest(UUID id, @Schema(types = {"string", "null"}) String title) {}
}
