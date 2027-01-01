package com.bandup.modules.intake.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateIntakeUploadRequest(
        @NotBlank @Size(max = 40) @Schema(example = "TEST") String type,
        @NotBlank
                @Size(max = 40)
                @Schema(
                        description = "For TEST: AUDIO, IMAGE or COVER. For POST: IMAGE",
                        example = "AUDIO")
                String kind,
        @NotBlank
                @Size(max = 100)
                @Schema(
                        description =
                                "For TEST: audio/mpeg or audio/mp4 up to 50 MB; image/png, image/jpeg or image/webp up to 5 MB. For POST: image/jpeg up to 2 MB",
                        example = "audio/mpeg")
                String contentType) {}
