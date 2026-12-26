package com.bandup.modules.room.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SendMessageRequest(
        @Schema(description = "Drawn by the client; the same one again returns the first message")
                @NotNull
                UUID clientId,
        @NotBlank @Size(max = 1000) String content,
        @Schema(description = "The message this answers, if any") UUID replyToId) {}
