package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.ReviewDirection;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record WordResponse(
        UUID id,
        String term,
        String meaningVi,
        @Schema(types = {"string", "null"}) String ipa,
        UUID deckId,
        String deckTitle,
        @Schema(description = "EN_VI, then VI_EN") List<Due> directions) {
    @Schema(name = "WordDue")
    public record Due(
            ReviewDirection direction,
            @Schema(
                            types = {"integer", "null"},
                            description = "0 is today or overdue; null until the first answer")
                    Integer dueInDays) {}
}
