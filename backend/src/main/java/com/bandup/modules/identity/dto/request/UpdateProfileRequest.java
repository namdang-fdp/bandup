package com.bandup.modules.identity.dto.request;

import com.bandup.modules.identity.enumType.TargetExam;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

import io.swagger.v3.oas.annotations.media.Schema;

/** Replaces every field. The UI locale has its own request, so a stale form cannot undo it. */
public record UpdateProfileRequest(
        @NotBlank @Size(max = 128) @Pattern(regexp = "\\P{Cntrl}*") String displayName,
        @Schema(
                        types = {"string", "null"},
                        description = "Null together with targetLevel clears the goal.")
                TargetExam targetExam,
        @Schema(
                        types = {"string", "null"},
                        description = "VSTEP: B1, B2, C1. IELTS: 1.0 to 9.0 in steps of 0.5.")
                String targetLevel,
        @Schema(types = {"string", "null"}) LocalDate examDate,
        @NotNull @Pattern(regexp = "vi|en") String explanationLocale,
        @NotNull @Schema(description = "IANA zone id", example = "Asia/Ho_Chi_Minh")
                String timezone) {
    public UpdateProfileRequest {
        displayName = displayName == null ? null : displayName.strip();
    }
}
