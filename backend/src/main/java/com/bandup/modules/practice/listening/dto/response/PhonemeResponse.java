package com.bandup.modules.practice.listening.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record PhonemeResponse(
        @Schema(description = "In the International Phonetic Alphabet") String ipa,
        @Schema(description = "0 to 100") int score,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "The sound that was heard instead; null when this one was fine")
                String heard) {}
