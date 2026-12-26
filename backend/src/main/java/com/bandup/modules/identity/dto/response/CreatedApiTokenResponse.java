package com.bandup.modules.identity.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreatedApiTokenResponse(
        @Schema(description = "Shown this once. It cannot be read again") String token,
        ApiTokenResponse details) {
    /** Keeps the token out of anything that prints this record. */
    @Override
    public String toString() {
        return "CreatedApiTokenResponse[details=" + details + "]";
    }
}
