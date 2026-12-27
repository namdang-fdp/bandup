package com.bandup.modules.intake.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record RetractPackageRequest(
        @NotBlank
                @Size(max = 1000)
                @Pattern(regexp = "[^\\x00\\p{Cs}]*")
                @Schema(description = "Tells the sender why")
                String note) {
    public RetractPackageRequest {
        note = note == null ? null : note.strip();
    }
}
