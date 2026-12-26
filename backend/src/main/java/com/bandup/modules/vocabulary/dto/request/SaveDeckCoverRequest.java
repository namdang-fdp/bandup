package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record SaveDeckCoverRequest(
        @NotBlank @Size(max = 200) @Schema(description = "The key of the finished upload")
                String uploadKey) {}
