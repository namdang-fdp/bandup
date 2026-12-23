package com.bandup.modules.practice.attempt.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Questions that are left out keep what was saved before. */
public record SaveAnswersRequest(
        @NotEmpty @Size(max = 100) List<@NotNull @Valid AnswerItem> answers) {
    /** Postgres stores neither NUL nor half a surrogate pair. */
    private static final String TEXT = "[^\\x00\\p{Cs}]*";

    @Schema(
            name = "AnswerItemRequest",
            description = "Without choices and text the saved answer is cleared")
    public record AnswerItem(
            @NotNull UUID questionId,
            @Size(max = 12) @Schema(description = "Option keys of a picked answer")
                    List<@NotNull @Size(max = 1000) @Pattern(regexp = TEXT) String> choices,
            @Size(max = 20_000)
                    @Pattern(regexp = TEXT)
                    @Schema(description = "A typed or written answer")
                    String text,
            Boolean markedForReview) {
        public AnswerItem {
            choices = choices == null ? List.of() : choices;
            markedForReview = markedForReview != null && markedForReview;
        }
    }
}
