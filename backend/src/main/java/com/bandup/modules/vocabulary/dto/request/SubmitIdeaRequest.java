package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.IdeaLevel;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SubmitIdeaRequest(
        @NotNull UUID questionId,
        @NotNull IdeaLevel targetLevel,
        @NotBlank
                @Size(max = 1500)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Pattern(regexp = "(?s).*\\p{L}.*")
                @Schema(description = "English, with Vietnamese where a word is missing")
                String answer) {
    public SubmitIdeaRequest {
        answer = VocabItemRequest.strip(answer);
    }
}
