package com.bandup.modules.room.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record SdpRequest(
        @Schema(description = "The browser's answer") @NotBlank @Size(max = LONGEST) String sdp) {
    /** Far more than twelve people with two pictures each. */
    static final int LONGEST = 300_000;
}
