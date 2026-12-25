package com.bandup.modules.practice.listening.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record ClipDetailResponse(
        ClipResponse clip,
        @Schema(description = "Several files play one after the other. Signed; work for one hour")
                List<String> mediaUrls,
        @Schema(
                        types = {"string", "null"},
                        description = "Only for a lesson")
                String sourceName,
        @Schema(
                        types = {"string", "null"},
                        description = "Only for a lesson")
                String sourceUrl,
        @Schema(description = "Cover the lower part of the picture until the sentence is done")
                boolean burnedInCaptions,
        @Schema(
                        description =
                                "False: speech is not scored now; recording and listening back still work")
                boolean speechScoring,
        List<ClipSentenceResponse> sentences) {}
