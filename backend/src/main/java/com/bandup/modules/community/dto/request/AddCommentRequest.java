package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AddCommentRequest(
        @Schema(description = "Plain text with at most two links")
                @NotBlank
                @Size(max = 2000)
                @Pattern(regexp = EditCommentRequest.TEXT)
                String text,
        @Schema(description = "The comment to answer; it must not be an answer itself")
                UUID parentId,
        @Schema(
                        description =
                                "Below a test: the part it is about. Answers take the one of their comment.")
                @Size(max = 50)
                @Pattern(regexp = "[A-Z0-9_]+")
                String partCode) {
    public AddCommentRequest {
        text = EditCommentRequest.tidy(text);
    }
}
