package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.WordLevel;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What everybody may see of a deck: neither who made it nor their progress. */
public record SharedDeckResponse(
        UUID id,
        String title,
        @Schema(types = {"string", "null"}) String description,
        @Schema(
                        types = {"string", "null"},
                        description = "The book and part the words come from")
                String source,
        @Schema(
                        types = {"object", "null"},
                        description = "The part of a test the words come from")
                DeckReadingResponse reading,
        @Schema(
                        types = {"string", "null"},
                        description = "The uploaded picture. Signed; works for one hour")
                String coverUrl,
        @Schema(description = "In the order they were added") List<Card> items) {
    @Schema(name = "SharedCard")
    public record Card(
            UUID id,
            String term,
            String meaningVi,
            @Schema(types = {"string", "null"}) String partOfSpeech,
            @Schema(types = {"string", "null"}) String ipa,
            @Schema(types = {"string", "null"}) String exampleEn,
            @Schema(types = {"string", "null"}) String exampleVi,
            List<String> collocations,
            List<String> wordFamily,
            List<String> synonyms,
            List<String> antonyms,
            @Schema(types = {"string", "null"}) WordLevel level,
            @Schema(types = {"string", "null"}) String topic,
            @Schema(types = {"string", "null"}) String sourceSentence,
            @Schema(types = {"string", "null"}) String sourceRef) {}
}
