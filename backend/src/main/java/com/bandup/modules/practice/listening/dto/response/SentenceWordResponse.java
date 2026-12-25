package com.bandup.modules.practice.listening.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record SentenceWordResponse(
        @Schema(description = "As written, with its punctuation") String text,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the dictionary does not have it")
                String ipa) {}
