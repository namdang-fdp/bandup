package com.bandup.modules.content.catalog.dto.request;

import com.bandup.modules.content.catalog.enumType.MediaKind;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateUploadRequest(
        @NotNull MediaKind kind,
        @NotBlank
                @Size(max = 100)
                @Schema(
                        description =
                                "AUDIO: audio/mpeg or audio/mp4, up to 50 MB. IMAGE and COVER: image/png, image/jpeg or image/webp, up to 5 MB.",
                        example = "audio/mpeg")
                String contentType) {}
