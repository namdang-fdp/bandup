package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record SaveMeaningRequest(
        @NotBlank @Size(max = 1000) @Pattern(regexp = VocabItemRequest.TEXT) String meaningVi,
        @Size(max = 50)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Schema(description = "Of that meaning. Left out, the card keeps the one it has")
                String partOfSpeech) {
    public SaveMeaningRequest {
        meaningVi = VocabItemRequest.strip(meaningVi);
        partOfSpeech = VocabItemRequest.strip(partOfSpeech);
    }
}
