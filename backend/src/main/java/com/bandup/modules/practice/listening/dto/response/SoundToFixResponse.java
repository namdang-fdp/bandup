package com.bandup.modules.practice.listening.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record SoundToFixResponse(
        @Schema(description = "Position of the word in the sentence, first is 0") int wordIndex,
        @Schema(description = "Position of the sound in the phonemes of that word, first is 0")
                int phonemeIndex) {}
