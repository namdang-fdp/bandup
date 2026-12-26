package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.IdeaKind;
import com.bandup.modules.vocabulary.enumType.IdeaTopic;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record AddIdeaQuestionsRequest(
        @NotNull @Size(min = 1, max = 100) List<@NotNull @Valid Question> questions) {
    /** Plain text, never Markdown or HTML. */
    @Schema(name = "NewIdeaQuestion")
    public record Question(
            @NotNull IdeaTopic topic,
            @NotNull IdeaKind kind,
            @NotBlank @Size(max = 500) @Pattern(regexp = VocabItemRequest.TEXT) String promptEn,
            @NotBlank
                    @Size(max = 500)
                    @Pattern(regexp = VocabItemRequest.TEXT)
                    @Schema(description = "The same question in Vietnamese")
                    String promptVi) {
        public Question {
            promptEn = VocabItemRequest.strip(promptEn);
            promptVi = VocabItemRequest.strip(promptVi);
        }
    }
}
