package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.Parameter;

public record FindSharedWordsRequest(
        @Parameter(description = "Part of an English word or phrase, in any case")
                @NotBlank
                @Size(max = 200)
                @Pattern(regexp = VocabItemRequest.TEXT)
                String query) {
    public FindSharedWordsRequest {
        query = VocabItemRequest.strip(query);
    }
}
