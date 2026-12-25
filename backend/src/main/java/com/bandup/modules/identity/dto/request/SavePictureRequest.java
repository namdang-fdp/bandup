package com.bandup.modules.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record SavePictureRequest(
        @NotBlank @Size(max = 200) @Schema(description = "The key of the finished upload")
                String uploadKey) {}
