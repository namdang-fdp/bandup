package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.TimerAction;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import io.swagger.v3.oas.annotations.media.Schema;

public record TimerActionRequest(
        @NotNull TimerAction action,
        @Schema(description = "Of the clock the learner saw when pressing") @Min(0) int version) {}
