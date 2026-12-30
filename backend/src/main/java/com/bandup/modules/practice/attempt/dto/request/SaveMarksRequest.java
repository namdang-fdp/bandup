package com.bandup.modules.practice.attempt.dto.request;

import com.bandup.modules.practice.attempt.enumType.MarkColor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** All marks of one part. What is left out is gone. */
public record SaveMarksRequest(
        @NotNull
                @PositiveOrZero
                @Schema(description = "The one these marks started from. 0 before the first save")
                Integer revision,
        @Size(max = 200) List<@NotNull @Valid HighlightItem> highlights,
        @Size(max = 5000) @Pattern(regexp = TEXT) String scratch,
        @Size(max = 100)
                @Schema(
                        description =
                                "Option keys that were ruled out, by question id. Always empty for a writing part")
                Map<
                                @NotNull UUID,
                                @NotNull @Size(max = 12) List<
                                        @NotNull @Size(max = 20) @Pattern(regexp = TEXT) String>>
                        struck,
        @Size(max = 100) @Schema(description = "Always empty in a mock exam and for a writing part")
                List<@NotNull @Valid WordItem> words) {
    /** Postgres stores neither NUL nor half a surrogate pair. */
    private static final String TEXT = "[^\\x00\\p{Cs}]*";

    public SaveMarksRequest {
        highlights = highlights == null ? List.of() : highlights;
        scratch = scratch == null ? "" : scratch;
        struck = struck == null ? Map.of() : struck;
        words = words == null ? List.of() : words;
    }

    @Schema(
            name = "HighlightRequest",
            description =
                    "Places count in the text of the passage, or of the question of a writing part, without its Markdown")
    public record HighlightItem(
            @NotNull @PositiveOrZero Integer start,
            @NotNull @Positive @Schema(description = "The first place behind it") Integer end,
            @NotNull MarkColor color,
            @Size(max = 500) @Pattern(regexp = TEXT) String note) {
        public HighlightItem {
            note = note == null ? "" : note;
        }
    }

    @Schema(name = "MarkedWordRequest")
    public record WordItem(
            @NotBlank @Size(max = 80) @Pattern(regexp = TEXT) String text,
            @NotNull
                    @Size(max = 500)
                    @Pattern(regexp = TEXT)
                    @Schema(description = "The sentence the word was met in")
                    String sentence,
            @NotNull @PositiveOrZero Integer start) {}
}
