package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.DeckFlagReason;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record ReportDeckRequest(
        @NotNull DeckFlagReason reason,
        @Size(max = 500)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Schema(description = "Plain text, such as which card is wrong")
                String note) {
    public ReportDeckRequest {
        note = VocabItemRequest.strip(note);
    }
}
