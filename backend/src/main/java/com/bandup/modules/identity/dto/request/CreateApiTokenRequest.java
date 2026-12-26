package com.bandup.modules.identity.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

/** Absent {@code days} is 90, absent {@code bulk} is false. */
public record CreateApiTokenRequest(
        @NotBlank
                @Size(max = 60)
                @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*")
                @Schema(example = "Claude Code")
                String name,
        @Min(1) @Max(365) Integer days,
        @Schema(description = "Large amounts. Administrators only") Boolean bulk) {
    public CreateApiTokenRequest {
        name = name == null ? null : name.strip();
        if (days == null) days = 90;
        if (bulk == null) bulk = false;
    }
}
