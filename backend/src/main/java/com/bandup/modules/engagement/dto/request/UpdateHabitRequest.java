package com.bandup.modules.engagement.dto.request;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.util.Set;

import io.swagger.v3.oas.annotations.media.Schema;

/** Replaces every field. */
public record UpdateHabitRequest(
        @NotNull @Schema(description = "10, 20 or 40", example = "20") Integer goalMinutes,
        @NotNull Boolean reminderEnabled,
        @NotNull
                @Pattern(regexp = "(0[5-9]|1\\d|2[0-2]):(00|30)|23:00")
                @Schema(
                        description = "On the learner's clock, every half hour from 05:00 to 23:00",
                        example = "20:00")
                String reminderTime) {
    @AssertTrue
    @Schema(hidden = true)
    public boolean isGoalOffered() {
        return goalMinutes == null || Set.of(10, 20, 40).contains(goalMinutes);
    }
}
