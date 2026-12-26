package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.TimerMode;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import io.swagger.v3.oas.annotations.media.Schema;

public record TimerSettingsRequest(
        @NotNull TimerMode mode,
        @Min(5) @Max(120) int focusMinutes,
        @Min(1) @Max(30) int shortBreakMinutes,
        @Min(1) @Max(60) int longBreakMinutes,
        @Min(1) @Max(12) int rounds,
        @Schema(description = "Whether guests may use the clock too; ignored when studying alone")
                boolean guestsControl) {}
