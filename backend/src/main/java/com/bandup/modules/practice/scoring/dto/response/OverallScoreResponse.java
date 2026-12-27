package com.bandup.modules.practice.scoring.dto.response;

import com.bandup.modules.practice.scoring.enumType.ScoreScale;

import java.math.BigDecimal;

import io.swagger.v3.oas.annotations.media.Schema;

/** The mean of the four skills. AI graded two of them, so it is always an estimate. */
public record OverallScoreResponse(
        BigDecimal score,
        ScoreScale scale,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "B1, B2 or C1 for VSTEP. Null below B1 and for IELTS, which has no levels")
                String level) {}
