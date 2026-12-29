package com.bandup.modules.identity.dto.response;

import com.bandup.modules.identity.enumType.ErasureStatus;
import com.bandup.modules.identity.enumType.ErasureStepState;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ErasureResponse(
        UUID id,
        ErasureStatus status,
        Instant orderedAt,
        @Schema(description = "Nothing is deleted before it, nothing can be taken back after it")
                Instant startsAt,
        @Schema(types = {"string", "null"}) Instant finishedAt,
        List<Step> steps) {
    public record Step(
            @Schema(description = "One part of the system", example = "practice") String part,
            ErasureStepState state,
            @Schema(
                            types = {"string", "null"},
                            description = "The type of the error when it failed")
                    String error,
            @Schema(types = {"string", "null"}) Instant finishedAt) {}
}
