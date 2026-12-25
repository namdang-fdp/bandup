package com.bandup.modules.content.review.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record RequestChangesRequest(
        @NotNull @Schema(description = "Id of the SUBMIT step you read, as when publishing")
                UUID submissionId,
        @NotBlank
                @Size(max = 1000)
                @Pattern(regexp = "[^\\x00\\p{Cs}]*")
                @Schema(description = "Tells the author why")
                String note) {
    public RequestChangesRequest {
        note = note == null ? null : note.strip();
    }
}
