package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SaveMeaningRequest(
        @NotBlank @Size(max = 1000) @Pattern(regexp = VocabItemRequest.TEXT) String meaningVi) {
    public SaveMeaningRequest {
        meaningVi = VocabItemRequest.strip(meaningVi);
    }
}
