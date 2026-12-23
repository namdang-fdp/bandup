package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** Plain text, never Markdown or HTML. What is left out is stored as empty. */
public record VocabItemRequest(
        @NotBlank
                @Size(max = 200)
                @Pattern(regexp = TEXT)
                @Schema(description = "The English word or phrase")
                String term,
        @NotBlank @Size(max = 1000) @Pattern(regexp = TEXT) String meaningVi,
        @Size(max = 50) @Pattern(regexp = TEXT) String partOfSpeech,
        @Size(max = 200) @Pattern(regexp = TEXT) String ipa,
        @Size(max = 1000) @Pattern(regexp = TEXT) String exampleEn,
        @Size(max = 1000) @Pattern(regexp = TEXT) String exampleVi,
        @Size(max = 20) @Schema(description = "Phrases the word is often part of")
                List<@NotBlank @Size(max = 200) @Pattern(regexp = TEXT) String> collocations) {
    /** Postgres stores neither NUL nor half a surrogate pair. */
    static final String TEXT = "[^\\x00\\p{Cs}]*";

    public VocabItemRequest {
        term = strip(term);
        meaningVi = strip(meaningVi);
        partOfSpeech = strip(partOfSpeech);
        ipa = strip(ipa);
        exampleEn = strip(exampleEn);
        exampleVi = strip(exampleVi);
        collocations =
                collocations == null
                        ? List.of()
                        : collocations.stream().map(VocabItemRequest::strip).toList();
    }

    /** Null when nothing is left. */
    static String strip(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
