package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record PostNoteRequest(
        @Schema(description = "The author reads it")
                @NotBlank
                @Size(max = 1000)
                @Pattern(regexp = EditCommentRequest.TEXT)
                String note) {
    public PostNoteRequest {
        note = EditCommentRequest.tidy(note);
    }
}
