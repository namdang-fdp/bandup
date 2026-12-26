package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateDeckCoverUploadRequest(
        @NotBlank
                @Size(max = 100)
                @Schema(description = "image/png, image/jpeg or image/webp", example = "image/png")
                String contentType) {}
