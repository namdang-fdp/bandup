package com.bandup.modules.practice.attempt.dto.response;

import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AttemptSummaryResponse(
        UUID id,
        UUID testId,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the test no longer exists")
                String testTitle,
        ExamCode examCode,
        AttemptMode mode,
        AttemptStatus status,
        List<String> partCodes,
        Instant startedAt,
        @Schema(types = {"string", "null"}) Instant deadlineAt,
        @Schema(types = {"string", "null"}) Instant submittedAt,
        @Schema(description = "One per graded skill; empty before submitting")
                List<ScoreResponse> scores) {}
