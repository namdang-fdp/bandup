package com.bandup.modules.engagement.dto.response;

import com.bandup.modules.engagement.enumType.DayStatus;

import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record HabitResponse(
        @Schema(
                        types = {"integer", "null"},
                        description = "Null until the learner chose a goal")
                Integer goalMinutes,
        boolean reminderEnabled,
        @Schema(
                        types = {"string", "null"},
                        example = "20:00",
                        description = "Null until the learner chose a goal")
                String reminderTime,
        @Schema(description = "IANA zone id the days are counted in") String timezone,
        LocalDate today,
        int minutesToday,
        boolean goalMet,
        @Schema(description = "Days studied in a row; one missed day a week does no harm")
                int streak,
        int longestStreak,
        @Schema(description = "This week, Monday first") List<Day> week) {
    @Schema(name = "HabitDay")
    public record Day(
            LocalDate date,
            @Schema(
                            description =
                                    "RESTED was missed but kept the streak. AHEAD also stands for today until something is studied")
                    DayStatus status) {}
}
