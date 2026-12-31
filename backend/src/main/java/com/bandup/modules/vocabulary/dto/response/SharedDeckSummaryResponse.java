package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.DeckKind;
import com.bandup.modules.vocabulary.enumType.DeckShelf;
import com.bandup.modules.vocabulary.enumType.DeckTopic;
import com.bandup.modules.vocabulary.enumType.WordLevel;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What everybody may see of a deck: neither who made it nor their progress. */
public record SharedDeckSummaryResponse(
        UUID id,
        String title,
        @Schema(types = {"string", "null"}) String description,
        @Schema(types = {"string", "null"}) DeckKind kind,
        @Schema(types = {"string", "null"}) DeckTopic topic,
        @Schema(
                        types = {"string", "null"},
                        description = "Its place in the library; null when it has none")
                DeckShelf shelf,
        @Schema(
                        types = {"string", "null"},
                        description = "The level most of its cards have; null when none has one")
                WordLevel level,
        long itemCount,
        @Schema(
                        types = {"string", "null"},
                        description = "The first card's term; null for an empty deck")
                String coverTerm,
        @Schema(
                        types = {"string", "null"},
                        description = "The uploaded picture. Signed; works for one hour")
                String coverUrl,
        @Schema(
                        types = {"string", "null"},
                        description = "The newest deck I saved from it")
                UUID savedDeckId) {}
