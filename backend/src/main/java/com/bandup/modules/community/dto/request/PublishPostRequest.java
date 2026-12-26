package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PublishPostRequest(
        @Schema(description = "Id of the last SUBMIT step the reviewer read") @NotNull
                UUID submissionId) {}
