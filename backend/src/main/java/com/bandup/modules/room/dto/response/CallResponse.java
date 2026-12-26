package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.CallMode;
import com.bandup.modules.room.enumType.CallQuality;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record CallResponse(
        @Schema(description = "What this month still allows, for all rooms alike") CallMode mode,
        @Schema(description = "The best camera picture right now: LOW while the room studies")
                CallQuality quality,
        @Schema(description = "Video minutes the reader has left today") int minutesLeft,
        int maxPeople,
        int maxCameras,
        @Schema(
                        description = "The reader's own seat, or null",
                        types = {"string", "null"})
                UUID seatId,
        @Schema(description = "Without people the reader blocked or who blocked them")
                List<CallPersonResponse> people) {}
