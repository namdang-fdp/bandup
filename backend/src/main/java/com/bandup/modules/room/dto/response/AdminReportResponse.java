package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.ReportKind;
import com.bandup.modules.room.enumType.ReportReason;
import com.bandup.modules.room.enumType.ReportStatus;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AdminReportResponse(
        UUID id,
        ReportKind kind,
        UUID roomId,
        String roomName,
        @Schema(description = "It happened in the alley, which has no name") boolean alley,
        boolean roomOpen,
        @Schema(
                        description = "Whom it is about; null for a room",
                        types = {"object", "null"})
                Person person,
        @Schema(
                        description =
                                "The text as it was when reported; null 90 days after handling",
                        types = {"string", "null"})
                String messageText,
        @Schema(description = "Whether the reported message can still be deleted")
                boolean messageShown,
        ReportReason reason,
        @Schema(types = {"string", "null"}) String note,
        @Schema(types = {"string", "null"}) String reporterName,
        ReportStatus status,
        Instant createdAt,
        @Schema(types = {"string", "null"}) Instant handledAt,
        @Schema(types = {"string", "null"}) String handledByName) {
    @Schema(name = "ReportedPersonResponse")
    public record Person(
            UUID userId,
            @Schema(types = {"string", "null"}) String displayName,
            @Schema(description = "Kept out of all calls") boolean callLocked,
            @Schema(
                            description =
                                    "No microphone and no chat in the alley until the open reports are handled")
                    boolean alleyLocked) {}
}
