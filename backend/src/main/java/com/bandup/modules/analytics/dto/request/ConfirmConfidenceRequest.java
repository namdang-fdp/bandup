package com.bandup.modules.analytics.dto.request;

import com.bandup.modules.analytics.enumType.Confidence;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What the learner said about the guesses they were shown. */
public record ConfirmConfidenceRequest(
        @Schema(description = "The learner did not want to answer; answers are ignored")
                boolean skipped,
        @NotNull @Size(max = 200) List<@NotNull @Valid Answer> answers) {
    @Schema(name = "ConfirmedConfidenceRequest")
    public record Answer(@NotNull UUID questionId, @NotNull Confidence confidence) {}
}
