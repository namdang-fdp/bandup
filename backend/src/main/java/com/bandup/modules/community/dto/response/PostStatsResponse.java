package com.bandup.modules.community.dto.response;

import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** Numbers for the author. They never say who read it. */
public record PostStatsResponse(
        @Schema(description = "People who opened it, each counted once a day") long viewCount,
        PostReactionsResponse reactions,
        long savedCount,
        long commentCount,
        @Schema(description = "The last 30 days in Vietnam, oldest first") List<Day> days) {
    @Schema(name = "PostDayViews")
    public record Day(LocalDate day, int views) {}
}
