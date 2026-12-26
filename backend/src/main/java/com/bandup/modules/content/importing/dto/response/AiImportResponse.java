package com.bandup.modules.content.importing.dto.response;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.importing.enumType.ImportFailure;
import com.bandup.modules.content.importing.enumType.ImportStatus;
import com.bandup.modules.content.importing.enumType.ImportStep;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AiImportResponse(
        UUID id,
        ExamCode examCode,
        String title,
        @Schema(description = "EXTRACTING while it runs, then COMPLETED or FAILED")
                ImportStatus status,
        @Schema(
                        types = {"string", "null"},
                        description = "Null before the first one starts")
                ImportStep step,
        int stepsDone,
        int stepsTotal,
        @Schema(types = {"string", "null"}) ImportFailure error,
        @Schema(
                        types = {"string", "null"},
                        description = "The file that is to blame")
                String errorFile,
        @Schema(
                        types = {"string", "null"},
                        description = "The draft, once COMPLETED")
                UUID testId,
        Instant createdAt) {}
