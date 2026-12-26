package com.bandup.modules.intake.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record ReturnPackageRequest(
        @NotEmpty @Size(max = 200) List<PackageItemsRequest.@NotNull @Valid Item> items,
        @NotBlank
                @Size(max = 1000)
                @Pattern(regexp = "[^\\x00\\p{Cs}]*")
                @Schema(description = "Tells the sender why")
                String note) {
    public ReturnPackageRequest {
        note = note == null ? null : note.strip();
    }
}
