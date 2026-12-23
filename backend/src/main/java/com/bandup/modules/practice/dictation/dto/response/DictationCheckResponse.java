package com.bandup.modules.practice.dictation.dto.response;

import com.bandup.modules.practice.dictation.policy.WordDiffPolicy.Word;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record DictationCheckResponse(
        @Schema(description = "First is 0") int index,
        @Schema(description = "What was said") String sentence,
        String typed,
        int correctWords,
        int totalWords,
        List<Word> words) {}
