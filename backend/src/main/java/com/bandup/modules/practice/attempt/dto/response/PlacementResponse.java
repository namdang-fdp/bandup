package com.bandup.modules.practice.attempt.dto.response;

import com.bandup.modules.practice.attempt.enumType.PlacementStatus;
import com.bandup.modules.practice.enumType.Skill;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Skills nobody can be placed in now are left out. */
public record PlacementResponse(List<Part> parts) {
    @Schema(name = "PlacementPart")
    public record Part(
            Skill skill,
            UUID testId,
            PlacementStatus status,
            @Schema(
                            types = {"string", "null"},
                            description = "While IN_PROGRESS or DONE")
                    UUID attemptId,
            int questionCount,
            @Schema(description = "About how long it takes; no clock runs") int durationSeconds,
            @Schema(
                            types = {"number", "null"},
                            description = "An estimate out of ten, once DONE")
                    BigDecimal score) {}
}
