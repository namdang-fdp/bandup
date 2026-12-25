package com.bandup.modules.practice.listening.dto.response;

import com.bandup.modules.practice.listening.enumType.SpokenWordStatus;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record SpokenWordResponse(
        @Schema(
                        types = {"integer", "null"},
                        description =
                                "Position in the sentence, first is 0; null for an INSERTED word")
                Integer index,
        String text,
        SpokenWordStatus status,
        @Schema(
                        types = {"integer", "null"},
                        description = "0 to 100; null for an OMITTED word")
                Integer score,
        @Schema(
                        types = {"integer", "null"},
                        description = "Within the recording; null for an OMITTED word")
                Integer startMs,
        @Schema(
                        types = {"integer", "null"},
                        description = "Null when startMs is")
                Integer endMs,
        List<PhonemeResponse> phonemes) {}
