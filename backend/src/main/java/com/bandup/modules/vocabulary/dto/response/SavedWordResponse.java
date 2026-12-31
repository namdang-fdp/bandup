package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.SavedWordStatus;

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
                                "WAITING for a meaning, READY with a card of its own, NEEDS_MEANING from me, or KNOWN_BEFORE in one of my decks. Null in an attempt from before words became cards, see POST /attempts/{attemptId}/words")
                SavedWordStatus status,
        @Schema(types = {"string", "null"}) String meaningVi,
        @Schema(types = {"string", "null"}) String partOfSpeech,
        @Schema(types = {"string", "null"}) String ipa,
        @Schema(description = "AI wrote the meaning and I did not change it") boolean byAi,
        @Schema(
                        types = {"string", "null"},
                        description = "The deck with its card")
                UUID deckId,
        @Schema(types = {"string", "null"}) String deckTitle) {}
