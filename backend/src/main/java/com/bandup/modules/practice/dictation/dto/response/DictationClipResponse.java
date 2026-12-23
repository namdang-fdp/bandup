package com.bandup.modules.practice.dictation.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record DictationClipResponse(
        UUID id,
        String partCode,
        @Schema(types = {"string", "null"}) String title,
        int sentenceCount,
        @Schema(description = "Sentences the learner tried") int triedCount,
        @Schema(description = "Right words in the last try of those sentences") int correctWords,
        @Schema(description = "All words of those sentences") int totalWords) {}
