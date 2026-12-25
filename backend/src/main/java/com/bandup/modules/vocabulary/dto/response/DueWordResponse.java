package com.bandup.modules.vocabulary.dto.response;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record DueWordResponse(
        @Schema(description = "Where to send the answer") UUID deckId,
        VocabItemResponse card,
        @Schema(description = "Days until it comes back after HARD") int hardDays,
        @Schema(description = "Days until it comes back after GOOD") int goodDays,
        @Schema(
                        description =
                                "My other words with the same meaning, from any deck. Only for VI_EN, where one of them may be typed")
                List<String> sameMeaning) {}
