package com.bandup.modules.practice.speaking.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/** One answer from ai-service. Contract: ai-service/tests/contract/speaking-room.json. */
public record RoomAnswerRequest(
        @Min(1) int turn,
        @NotBlank String part,
        UUID questionId,
        boolean followUp,
        @NotBlank String question,
        @NotNull @Min(0) BigDecimal seconds,
        @Valid List<@NotNull Phrase> phrases,
        boolean recorded) {

    public record Phrase(
            @NotNull String text,
            int offsetMs,
            int durationMs,
            Double accuracy,
            Double fluency,
            @NotNull @Valid List<@NotNull Word> words) {}

    public record Word(
            @NotNull String text, int offsetMs, int durationMs, Double accuracy, String error) {}
}
