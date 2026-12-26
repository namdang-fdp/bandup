package com.bandup.modules.community.dto.request;

import com.bandup.modules.community.enumType.ReportReason;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record BlogReportRequest(
        @NotNull ReportReason reason,
        @Schema(description = "For the reviewers")
                @Size(max = 500)
                @Pattern(regexp = EditCommentRequest.TEXT)
                String note) {
    public BlogReportRequest {
        note = EditCommentRequest.tidy(note);
        if (note != null && note.isEmpty()) note = null;
    }
}
