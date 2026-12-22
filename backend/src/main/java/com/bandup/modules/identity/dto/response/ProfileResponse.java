package com.bandup.modules.identity.dto.response;

import com.bandup.modules.identity.enumType.TargetExam;

import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;

public record ProfileResponse(
        String displayName,
        TargetExam targetExam,
        String targetLevel,
        LocalDate examDate,
        @Schema(description = "Null until the user picks one; keep the browser's locale.")
                String uiLocale,
        String explanationLocale,
        String timezone) {}
