package com.bandup.modules.vocabulary.dto.response;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What everybody may see of a deck: neither who made it nor their progress. */
public record SharedDeckResponse(
        UUID id,
        String title,
        @Schema(types = {"string", "null"}) String description,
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
            List<String> collocations) {}
}
