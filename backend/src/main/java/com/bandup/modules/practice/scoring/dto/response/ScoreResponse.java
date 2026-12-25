package com.bandup.modules.practice.scoring.dto.response;

import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.enumType.ScoreScale;

import java.math.BigDecimal;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ScoreResponse(
        @Schema(
                        types = {"string", "null"},
                        description = "The part, or null for the whole skill")
                UUID sectionId,
        Skill skill,
        BigDecimal rawScore,
        BigDecimal maxScore,
        @Schema(
                        types = {"number", "null"},
                        description =
                                "Null unless every part of the skill or a placement test was taken")
                BigDecimal scaledScore,
        @Schema(types = {"string", "null"}) ScoreScale scale,
        @Schema(description = "True when no official formula exists") boolean estimate,
        @Schema(description = "Version of the formula", example = "VSTEP_V1")
                String scoringPolicy) {}
