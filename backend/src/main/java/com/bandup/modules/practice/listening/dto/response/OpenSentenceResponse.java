package com.bandup.modules.practice.listening.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record OpenSentenceResponse(
        @Schema(description = "First is 0") int index,
        String text,
        @Schema(description = "The boxes to fill in, in order") List<SentenceWordResponse> words,
        @Schema(
                        types = {"string", "null"},
                        description = "Vietnamese; null when there is none yet")
                String translation,
        @Schema(description = "Positions of the words given on EASY") List<Integer> givenOnEasy,
        @Schema(description = "Positions of the words given on MEDIUM")
                List<Integer> givenOnMedium) {}
