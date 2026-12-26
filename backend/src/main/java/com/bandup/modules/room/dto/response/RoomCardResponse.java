package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.RoomPrivacy;
import com.bandup.modules.room.enumType.TimerPhase;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** A room from outside. Has no code: only members may pass that on. */
public record RoomCardResponse(
        UUID id,
        String name,
        @Schema(types = {"string", "null"}) String description,
        RoomPrivacy privacy,
        @Schema(
                        description = "Null when the account is gone",
                        types = {"string", "null"})
                String hostName,
        int members,
        int maxMembers,
        @Schema(description = "Members with the room open now") int present,
        @Schema(description = "Whether the reader is a member") boolean joined,
        @Schema(description = "Messages the reader has not seen; 0 outside") int unread,
        @Schema(description = "Minutes of focus in one round of the clock") int focusMinutes,
        @Schema(description = "Minutes of the break after it") int breakMinutes,
        @Schema(
                        description = "Null unless the clock runs",
                        types = {"string", "null"})
                TimerPhase phase,
        @Schema(
                        description = "Null unless a Pomodoro runs",
                        types = {"string", "null"})
                Instant phaseEndsAt,
        @Schema(
                        description = "When the room studies together next, or since when it does",
                        types = {"string", "null"})
                Instant nextPlanAt) {}
