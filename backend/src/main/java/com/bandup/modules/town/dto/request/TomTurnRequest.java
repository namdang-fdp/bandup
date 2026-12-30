package com.bandup.modules.town.dto.request;

import com.bandup.modules.town.enumType.TomDoubt;
import com.bandup.modules.town.enumType.TomDrink;
import com.bandup.modules.town.enumType.TomStep;
import com.bandup.modules.town.policy.VisitPolicy;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record TomTurnRequest(
        @NotNull
                @Schema(
                        description =
                                "The same one when the same line is sent again: it counts once")
                UUID requestId,
        @NotNull TomStep step,
        @NotNull @Schema(description = "The drink he leans towards") TomDrink drink,
        @Schema(
                        description = "What is on his mind while he hesitates",
                        types = {"string", "null"})
                TomDoubt doubt,
        @NotNull @Size(max = 6) @Schema(description = "What the two said before, the newest last")
                List<@NotNull @Valid TomLineRequest> recent,
        @Size(min = 2, max = VisitPolicy.AUDIO_BYTES)
                @Schema(
                        description =
                                "PCM: 16 kHz, 16-bit, mono, at most 15 seconds. Either this or text",
                        types = {"string", "null"})
                byte[] audio,
        @Size(max = 300) @Schema(types = {"string", "null"}) String text) {}
