package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.ReportReason;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ReportRequest(
        @Schema(
                        description =
                                "Somebody in the room; left out for a message or the room itself",
                        types = {"string", "null"})
                UUID userId,
        @Schema(
                        description = "A chat message; left out for a person or the room itself",
                        types = {"string", "null"})
                UUID messageId,
        @NotNull ReportReason reason,
        @Schema(types = {"string", "null"}) @Size(max = 500) String note) {
    @AssertTrue
    @Schema(hidden = true)
    public boolean isAboutOneThing() {
        return userId == null || messageId == null;
    }
}
