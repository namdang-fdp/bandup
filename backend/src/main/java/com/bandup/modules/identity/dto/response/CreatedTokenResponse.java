package com.bandup.modules.identity.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreatedTokenResponse(
        @Schema(description = "Shown this once. It cannot be read again") String token,
        TokenResponse details) {
    /** Keeps the token out of anything that prints this record. */
    @Override
    public String toString() {
        return "CreatedTokenResponse[details=" + details + "]";
    }
}
