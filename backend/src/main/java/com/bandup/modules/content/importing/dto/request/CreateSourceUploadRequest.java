package com.bandup.modules.content.importing.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateSourceUploadRequest(
        @NotBlank
                @Size(max = 100)
                @Schema(description = "PDF or DOCX, up to 20 MB", example = "application/pdf")
                String contentType) {}
