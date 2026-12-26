package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ReturnDeckRequest(
        @NotNull @Schema(description = "As when publishing") UUID submissionId,
        @NotBlank
                @Size(max = 1000)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Schema(description = "Tells the owner why")
                String note) {
    public ReturnDeckRequest {
        note = VocabItemRequest.strip(note);
    }
}
