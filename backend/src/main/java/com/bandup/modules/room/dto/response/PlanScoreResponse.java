package com.bandup.modules.room.dto.response;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** A score somebody chose to show. */
public record PlanScoreResponse(
        UUID userId, String displayName, boolean me, UUID attemptId, List<SkillScore> scores) {
    /** {@code scaledScore} is null unless the whole skill was taken. */
    public record SkillScore(
            String skill,
            BigDecimal rawScore,
            BigDecimal maxScore,
            @Schema(types = {"number", "null"}) BigDecimal scaledScore) {}
}
