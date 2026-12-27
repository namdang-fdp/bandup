package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PublishDeckRequest(
        @NotNull
                @Schema(
                        description =
                                "submissionId of the deck you read, so you never publish something else")
                UUID submissionId) {}
