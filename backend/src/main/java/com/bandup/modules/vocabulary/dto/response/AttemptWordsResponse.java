package com.bandup.modules.vocabulary.dto.response;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What there is to learn from one submitted attempt. */
public record AttemptWordsResponse(
        @Schema(description = "In the order they were saved, part by part")
                List<SavedWordResponse> saved,
        @Schema(description = "My deck of saved words holds no more cards") boolean deckFull,
        @Schema(description = "How many places I highlighted") int highlights,
        @Schema(description = "How many of them have a note") int notes,
        @Schema(description = "Parts with a shared deck, in the order of the paper")
                List<PartDeck> decks) {
    @Schema(name = "PartDeck")
    public record PartDeck(
            String partCode,
            @Schema(description = "The shared deck") UUID deckId,
            String title,
            int itemCount,
            @Schema(
                            description =
                                    "Words of it that I answered right the last time, in any deck of mine")
                    int knownCount,
            @Schema(
                            types = {"string", "null"},
                            description = "My own copy")
                    UUID savedDeckId,
            List<Word> words) {}

    @Schema(name = "PartDeckWord")
    public record Word(
            UUID cardId,
            String term,
            String meaningVi,
            @Schema(types = {"string", "null"}) String partOfSpeech,
            @Schema(types = {"string", "null"}) String ipa,
            @Schema(
                            types = {"integer", "null"},
                            description =
                                    "Where the passage has it, without its Markdown. Null when it does not")
                    Integer start,
            @Schema(
                            types = {"integer", "null"},
                            description = "The first place behind it")
                    Integer end,
            @Schema(description = "One of my decks has it") boolean saved,
            @Schema(description = "I answered it right the last time") boolean known) {}
}
