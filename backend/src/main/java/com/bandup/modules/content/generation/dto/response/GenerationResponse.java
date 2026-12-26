package com.bandup.modules.content.generation.dto.response;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.generation.enumType.GenerationFailure;
import com.bandup.modules.content.generation.enumType.GenerationStatus;
import com.bandup.modules.content.generation.enumType.GenerationStep;
import com.bandup.modules.content.generation.enumType.TestLevel;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record GenerationResponse(
        UUID id,
        ExamCode examCode,
        String partCode,
        String topic,
        TestLevel level,
        GenerationStatus status,
        @Schema(
                        types = {"string", "null"},
                        description = "Null before the first one starts")
                GenerationStep step,
        int stepsDone,
        int stepsTotal,
        @Schema(types = {"string", "null"}) GenerationFailure error,
        @Schema(
                        types = {"string", "null"},
                        description = "The draft, once COMPLETED")
                UUID testId,
        Instant createdAt) {}
