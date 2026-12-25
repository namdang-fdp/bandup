package com.bandup.modules.practice.listening.dto.response;

import com.bandup.modules.practice.listening.enumType.DictationWordStatus;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record SentenceDictationResponse(
        @Schema(description = "Right words out of the scored ones, 0 to 100") int score,
        @Schema(description = "My best result for this sentence") int bestScore,
        int correctWords,
        @Schema(description = "Words that were not given") int scoredWords,
        @Schema(description = "One per word of the sentence, in order")
                List<DictationWordStatus> words) {}
