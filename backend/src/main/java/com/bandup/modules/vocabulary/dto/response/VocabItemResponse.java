package com.bandup.modules.vocabulary.dto.response;

import com.bandup.modules.vocabulary.enumType.ReviewDirection;
import com.bandup.modules.vocabulary.enumType.ReviewStatus;
import com.bandup.modules.vocabulary.enumType.WordLevel;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record VocabItemResponse(
        UUID id,
        String term,
        String meaningVi,
        @Schema(types = {"string", "null"}) String partOfSpeech,
        @Schema(types = {"string", "null"}) String ipa,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "Address of a file that reads the word; null when there is none")
                String sound,
        @Schema(types = {"string", "null"}) String exampleEn,
        @Schema(types = {"string", "null"}) String exampleVi,
        List<String> collocations,
        List<String> wordFamily,
        List<String> synonyms,
        List<String> antonyms,
        @Schema(types = {"string", "null"}) WordLevel level,
        @Schema(types = {"string", "null"}) String topic,
        @Schema(types = {"string", "null"}) String sourceSentence,
        @Schema(types = {"string", "null"}) String sourceRef,
        @Schema(description = "EN_VI, then VI_EN") List<Progress> reviews) {
    @Schema(name = "ReviewProgress")
    public record Progress(
            ReviewDirection direction,
            @Schema(description = "NEW until the first answer; REVIEW when the last one was right")
                    ReviewStatus state,
            @Schema(description = "Answers so far") int reps,
            @Schema(description = "How often a known word was forgotten") int lapses,
            @Schema(types = {"string", "null"}) Instant lastReviewedAt) {}
}
