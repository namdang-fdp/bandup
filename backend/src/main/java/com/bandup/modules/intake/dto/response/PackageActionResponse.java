package com.bandup.modules.intake.dto.response;

import com.bandup.modules.intake.enumType.ActionKind;
import com.bandup.modules.intake.enumType.ActionStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PackageActionResponse(
        UUID id,
        ActionKind kind,
        @Schema(
                        description =
                                "FAILED: stopped without an answer for some items. Start it again for the rest")
                ActionStatus status,
        @Schema(description = "How many items it works on") int total,
        @Schema(description = "Grows while it works") List<Result> results,
        @Schema(types = {"string", "null"}) String note,
        Instant createdAt) {
    @Schema(name = "PackageActionResultResponse")
    public record Result(
            UUID itemId,
            @Schema(description = "false: left behind, reason says why") boolean done,
            @Schema(
                            types = {"string", "null"},
                            description =
                                    "NEEDS_REVIEW, CHANGED, NOT_WAITING, DELETED, ALREADY_PUBLISHED, DUPLICATE; for SOLVE also ALREADY_SOLVED, NOT_SOLVED (no money left), NO_TRANSCRIPT, AI_FAILED; or the code of the module that owns the content")
                    String reason,
            @Schema(types = {"string", "null"}) String text) {}
}
