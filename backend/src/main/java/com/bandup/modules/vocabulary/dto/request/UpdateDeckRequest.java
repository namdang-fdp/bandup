package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckTopic;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record UpdateDeckRequest(
        @NotBlank @Size(max = 200) @Pattern(regexp = VocabItemRequest.TEXT) String title,
        @Size(max = 1000) @Pattern(regexp = VocabItemRequest.TEXT) String description,
        @Schema(description = "Leave it out for a deck without one") DeckTopic topic,
        @Schema(description = "Left out, it stays as it is") DeckKind kind,
        @Size(max = 200)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Schema(
                        description =
                                "Where the words come from, for reviewers. Left out, it stays as it is",
                        example = "Cambridge 18 Test 1 – P1")
                String source) {
    public UpdateDeckRequest {
        title = VocabItemRequest.strip(title);
        description = VocabItemRequest.strip(description);
        source = VocabItemRequest.strip(source);
    }
}
