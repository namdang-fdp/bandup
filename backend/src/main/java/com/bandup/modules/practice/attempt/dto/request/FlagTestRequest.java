package com.bandup.modules.practice.attempt.dto.request;

import com.bandup.modules.practice.attempt.enumType.FlagReason;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record FlagTestRequest(
        @Schema(description = "Leave it out to report the whole test") UUID questionId,
        @NotNull FlagReason reason,
        @Size(max = 500)
                @Pattern(regexp = "[^\\x00\\p{Cs}]*")
                @Schema(description = "Only reviewers read it")
                String note) {
    public FlagTestRequest {
        note = note == null || note.isBlank() ? null : note.strip();
    }

    @AssertTrue
    @Schema(hidden = true)
    public boolean isAboutAQuestion() {
        return questionId != null || reason != FlagReason.WRONG_ANSWER;
    }
}
