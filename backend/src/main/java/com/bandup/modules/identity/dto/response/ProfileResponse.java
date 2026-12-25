package com.bandup.modules.identity.dto.response;

import com.bandup.modules.identity.enumType.TargetExam;

import java.time.Instant;
import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;

public record ProfileResponse(
        String displayName,
        @Schema(types = {"string", "null"}) TargetExam targetExam,
        @Schema(types = {"string", "null"}) String targetLevel,
        @Schema(types = {"string", "null"}) LocalDate examDate,
        @Schema(
                        types = {"string", "null"},
                        description = "Null until the user picks one; keep the browser's locale.")
                String uiLocale,
        String explanationLocale,
        String timezone,
        Instant joinedAt,
        @Schema(
                        types = {"string", "null"},
                        description = "Works for one hour; null without a picture")
                String avatarUrl) {}
