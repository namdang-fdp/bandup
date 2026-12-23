package com.bandup.modules.practice.dictation.dto.response;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record DictationDetailResponse(
        UUID id,
        String partCode,
        @Schema(types = {"string", "null"}) String title,
        @Schema(description = "The whole clip. Signed; works for one hour") List<String> audioUrls,
        @Schema(description = "Words of every sentence, in order") List<Integer> wordCounts,
        @Schema(description = "The last try of each sentence tried; the others stay hidden")
                List<DictationCheckResponse> tried) {}
