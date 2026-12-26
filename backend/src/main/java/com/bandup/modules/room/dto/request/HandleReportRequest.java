package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.ReportStatus;

import jakarta.validation.constraints.NotNull;

import io.swagger.v3.oas.annotations.media.Schema;

public record HandleReportRequest(
        @Schema(description = "RESOLVED or DISMISSED; OPEN puts it back into the queue") @NotNull
                ReportStatus status) {}
