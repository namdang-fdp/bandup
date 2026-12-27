package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record ArchiveDeckRequest(
        @NotBlank
                @Size(max = 1000)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Schema(description = "Tells the owner why")
                String note) {
    public ArchiveDeckRequest {
        note = VocabItemRequest.strip(note);
    }
}
