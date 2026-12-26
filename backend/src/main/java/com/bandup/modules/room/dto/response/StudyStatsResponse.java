package com.bandup.modules.room.dto.response;

import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** How much a learner has studied, by their own days. */
public record StudyStatsResponse(
        @Schema(description = "The last 30 days with today, the oldest first") List<Day> days,
        @Schema(description = "The last 12 months with this one, the oldest first")
                List<Month> months,
        long totalSeconds,
        @Schema(description = "Focus of the longest session") long longestSeconds,
        long tasksDone) {
    @Schema(name = "StudyDayResponse")
    public record Day(LocalDate day, long seconds) {}

    @Schema(name = "StudyMonthResponse")
    public record Month(@Schema(example = "2026-12") String month, long seconds) {}
}
