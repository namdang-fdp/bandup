package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckShelf;
import com.bandup.modules.vocabulary.enumType.DeckTopic;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonIgnore;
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
        @Schema(
                        description =
                                "Where the deck stands in the library: whom it is for, then what it is about. Leave it out for the words of a book, which kind sorts, and when none fits")
                DeckShelf shelf,
        @Size(max = 200)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Schema(
                        description =
                                "The book and part the words come from. Learners see it as a small line inside the deck, so keep it out of the title: the title says what the words are about",
                        example = "Cambridge 18 Test 1 – P1")
                String source,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "The published test the words come from, together with partCode. Left out, a READING deck is linked by its source when that names one test")
                UUID testId,
        @Size(max = 50)
                @Pattern(regexp = VocabItemRequest.TEXT)
                @Schema(
                        types = {"string", "null"},
                        description = "The part of that test",
                        example = "READING_PASSAGE_1")
                String partCode,
        @Size(max = 500) List<@NotNull @Valid VocabItemRequest> items) {
    public CreateDeckRequest {
        title = VocabItemRequest.strip(title);
        description = VocabItemRequest.strip(description);
        source = VocabItemRequest.strip(source);
        partCode = VocabItemRequest.strip(partCode);
        items = items == null ? List.of() : items;
    }

    @AssertTrue
    @JsonIgnore
    @Schema(hidden = true)
    public boolean isReadingWhole() {
        return (testId == null) == (partCode == null);
    }
}
