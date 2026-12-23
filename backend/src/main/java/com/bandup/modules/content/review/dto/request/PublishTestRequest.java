package com.bandup.modules.content.review.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PublishTestRequest(
        @NotNull
                @Schema(
                        description =
                                "Id of the last SUBMIT step in the history. Read the history before the test, so it never names a version you have not seen.")
                UUID submissionId) {}
