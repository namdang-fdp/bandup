package com.bandup.modules.room.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record RoomTotalsResponse(
        int openRooms,
        @Schema(description = "People who are in at least one room") int members,
        @Schema(description = "People with a room open right now") int present,
        @Schema(description = "People in a call right now") int calling,
        @Schema(description = "Focus of everybody in the last 30 days, alone and in rooms")
                long focusSeconds,
        int openReports,
        @Schema(description = "Open alleys, also empty ones for some minutes") int openAlleys,
        @Schema(description = "People in the alleys right now") int strolling,
        CallBudgetResponse calls) {}
