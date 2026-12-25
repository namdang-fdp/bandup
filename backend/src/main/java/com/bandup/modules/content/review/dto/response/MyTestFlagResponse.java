package com.bandup.modules.content.review.dto.response;

import com.bandup.modules.content.review.enumType.FlagReason;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What authors learn about open reports: which question, and why. */
public record MyTestFlagResponse(
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the whole test is meant")
                UUID questionId,
        @Schema(types = {"string", "null"}) String partCode,
        @Schema(types = {"integer", "null"}) Integer questionNumber,
        FlagReason reason) {}
