package com.bandup.modules.intake.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PackageItemsRequest(@NotEmpty @Size(max = 200) List<@NotNull @Valid Item> items) {
    @Schema(name = "ReviewedItemRequest")
    public record Item(
            @NotNull UUID id,
            @NotNull
                    @Schema(description = "As you read it. An item sent again since is left behind")
                    UUID revision) {}
}
