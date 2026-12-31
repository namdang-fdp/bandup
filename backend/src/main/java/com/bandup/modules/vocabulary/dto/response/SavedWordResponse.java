package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.SavedWordStatus;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** A word I saved while reading, and the card it has. */
public record SavedWordResponse(
        @Schema(
                        types = {"string", "null"},
                        description = "Null until the word was looked after")
                UUID id,
        String partCode,
        String term,
        String sentence,
        @Schema(description = "Where it stands in the passage without its Markdown") int start,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "WAITING to be looked up, READY with a card of its own, NEEDS_MEANING from me, or KNOWN_BEFORE in one of my decks. Null in an attempt from before words became cards, see POST /attempts/{attemptId}/words")
                SavedWordStatus status,
        @Schema(types = {"string", "null"}) String meaningVi,
        @Schema(types = {"string", "null"}) String partOfSpeech,
        @Schema(
                        types = {"string", "null"},
                        description = "Of the card, or of the dictionary while there is no card")
                String ipa,
        @Schema(description = "AI wrote the meaning and I did not change it") boolean byAi,
        @Schema(
                        types = {"string", "null"},
                        description = "The deck with its card")
                UUID deckId,
        @Schema(types = {"string", "null"}) String deckTitle,
        @Schema(
                        description =
                                "The card has the first of several meanings, and I have not chosen yet")
                boolean needsCheck,
        @Schema(
                        description =
                                "What it can mean, to choose from: first as in the shared decks, then as in the dictionary. Empty for a word I had before and when nothing is known")
                List<Sense> senses) {
    @Schema(name = "SavedWordSense")
    public record Sense(
            @Schema(types = {"string", "null"}) String partOfSpeech,
            String meaningVi,
            @Schema(description = "From the Vietnamese Wiktionary, which has to be named")
                    boolean fromDictionary) {}
}
