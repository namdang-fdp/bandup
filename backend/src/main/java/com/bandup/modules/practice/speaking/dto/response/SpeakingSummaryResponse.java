package com.bandup.modules.practice.speaking.dto.response;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.speaking.enumType.EndReason;
import com.bandup.modules.practice.speaking.enumType.SpeakingMode;
import com.bandup.modules.practice.speaking.enumType.SpeakingStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SpeakingSummaryResponse(
        UUID id,
        UUID testId,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the test no longer exists")
                String testTitle,
        ExamCode examCode,
        SpeakingMode mode,
        int parts,
        SpeakingStatus status,
        @Schema(types = {"string", "null"}) EndReason endReason,
        @Schema(types = {"integer", "null"}) Integer seconds,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when nothing was said, so nothing is graded")
                GradingStatus grading,
        @Schema(types = {"number", "null"}) BigDecimal score,
        BigDecimal maxScore,
        Instant createdAt) {}
