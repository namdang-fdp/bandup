package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.CallSource;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record PublishRequest(
        @Schema(description = "The browser's offer") @NotBlank @Size(max = SdpRequest.LONGEST)
                String sdp,
        @NotEmpty @Size(max = 3) List<@Valid @NotNull Track> tracks) {
    @Schema(name = "PublishTrackRequest")
    public record Track(
            @Schema(description = "Its place in the offer")
                    @NotBlank
                    @Pattern(regexp = "[A-Za-z0-9_-]{1,32}")
                    String mid,
            @NotNull CallSource source) {}
}
