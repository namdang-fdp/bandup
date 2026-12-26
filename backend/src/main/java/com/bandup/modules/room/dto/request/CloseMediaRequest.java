package com.bandup.modules.room.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record CloseMediaRequest(
        @Schema(description = "The browser's offer without them")
                @NotBlank
                @Size(max = SdpRequest.LONGEST)
                String sdp,
        @Schema(description = "Own tracks") @NotNull @Size(max = 3) List<@NotNull UUID> trackIds,
        @Schema(description = "What came from others") @NotNull @Size(max = 40)
                List<@NotNull UUID> viewIds) {}
