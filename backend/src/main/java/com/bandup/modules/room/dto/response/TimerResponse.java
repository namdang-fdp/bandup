package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.TimerMode;
import com.bandup.modules.room.enumType.TimerPhase;
import com.bandup.modules.room.enumType.TimerStatus;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/** The page counts by itself from these moments, corrected by its distance to {@code now}. */
public record TimerResponse(
        TimerMode mode,
        TimerStatus status,
        TimerPhase phase,
        int round,
        int rounds,
        int focusMinutes,
        int shortBreakMinutes,
        int longBreakMinutes,
        boolean guestsControl,
        int phaseSeconds,
        @Schema(description = "What ran before the last pause") long elapsedMillis,
        @Schema(
                        description = "Null unless running",
                        types = {"string", "null"})
                Instant runningSince,
        @Schema(
                        description = "Null unless a Pomodoro runs",
                        types = {"string", "null"})
                Instant endsAt,
        int version,
        @Schema(description = "Whether the reader may press the buttons") boolean mayControl,
        @Schema(description = "The server's clock") Instant now) {}
