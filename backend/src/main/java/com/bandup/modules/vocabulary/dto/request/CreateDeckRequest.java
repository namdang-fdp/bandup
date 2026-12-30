package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckTopic;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateDeckRequest(
        @NotBlank @Size(max = 200) @Pattern(regexp = VocabItemRequest.TEXT) String title,
        @Size(max = 1000) @Pattern(regexp = VocabItemRequest.TEXT) String description,
        @Schema(
                        description =
                                "What the words were gathered for: READING for the words of a passage, COLLOCATION for phrases to use in Writing and Speaking, PARAPHRASE for pairs that say the same, SPELLING for words that are often misspelt. Leave it out when none fits")
                DeckKind kind,
        @Schema(
                        description =
                                "What most of the words are about. Leave it out when they are about several things")
                DeckTopic topic,
        @Size(max = 200)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Schema(
                        description =
                                "The book and part the words come from. Learners never see it, so keep it out of the title: the title says what the words are about",
                        example = "Cambridge 18 Test 1 – P1")
                String source,
        @Size(max = 500) List<@NotNull @Valid VocabItemRequest> items) {
    public CreateDeckRequest {
        title = VocabItemRequest.strip(title);
        description = VocabItemRequest.strip(description);
        source = VocabItemRequest.strip(source);
        items = items == null ? List.of() : items;
    }
}
