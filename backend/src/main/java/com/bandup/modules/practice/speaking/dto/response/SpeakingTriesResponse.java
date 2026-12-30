package com.bandup.modules.practice.speaking.dto.response;

import com.bandup.modules.practice.scoring.enumType.GradingStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SpeakingTriesResponse(
        @Schema(description = "False while the room is closed or its money is used up")
                boolean available,
        @Schema(description = "For one question. FAILED tries do not count") int maxTries,
        @Schema(description = "Oldest first") List<Try> tries) {

    @Schema(name = "SpeakingTry", description = "One question said again. It changes no score")
    public record Try(
            UUID id,
            @Schema(description = "Of the answer") int turn,
            GradingStatus status,
            @Schema(types = {"number", "null"}) BigDecimal seconds,
            @Schema(
                            types = {"array", "null"},
                            description = "Empty: silence. Null until SUCCEEDED")
                    List<SpeakingSessionResponse.Phrase> phrases,
            @Schema(
                            types = {"object", "null"},
                            description = "Null until SUCCEEDED")
                    SpeakingSessionResponse.Measures measures,
            @Schema(
                            types = {"string", "null"},
                            description = "What is better than the first time. Null after silence")
                    String improved,
            @Schema(
                            types = {"string", "null"},
                            description = "What would help most now. Null after silence")
                    String missing,
            @Schema(
                            types = {"string", "null"},
                            description = "Signed; works for one hour. Null once it is deleted")
                    String recordingUrl,
            Instant createdAt) {}
}
