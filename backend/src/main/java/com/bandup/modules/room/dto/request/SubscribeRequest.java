package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.CallQuality;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SubscribeRequest(@NotEmpty @Size(max = 40) List<@Valid @NotNull Wanted> tracks) {
    @Schema(name = "WantedTrackRequest")
    public record Wanted(
            @NotNull UUID trackId,
            @Schema(description = "Only matters for a camera") @NotNull CallQuality quality) {}
}
