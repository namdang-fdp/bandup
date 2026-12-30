package com.bandup.modules.practice.speaking.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record SendTryRequest(
        @Schema(description = "The key of the upload") @NotBlank @Size(max = 200)
                String uploadKey) {}
