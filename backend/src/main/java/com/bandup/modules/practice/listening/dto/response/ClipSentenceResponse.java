package com.bandup.modules.practice.listening.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record ClipSentenceResponse(
        @Schema(description = "First is 0") int index,
        int wordCount,
        @Schema(
                        types = {"integer", "null"},
                        description = "Null when nobody could tell")
                Integer startMs,
        @Schema(
                        types = {"integer", "null"},
                        description = "Null when startMs is")
                Integer endMs,
        @Schema(
                        types = {"string", "null"},
                        description = "Only once I have a result for this sentence")
                String text,
        @Schema(
                        types = {"object", "null"},
                        description = "Null until the first try")
                SentenceProgressResponse dictation,
        @Schema(
                        types = {"object", "null"},
                        description = "Null until the first try")
                SentenceProgressResponse shadowing) {}
