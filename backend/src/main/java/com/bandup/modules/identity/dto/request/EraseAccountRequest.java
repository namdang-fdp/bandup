package com.bandup.modules.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record EraseAccountRequest(
        @NotBlank @Size(max = 320) @Schema(description = "The user's address, typed again")
                String email,
        @NotBlank
                @Size(max = 200)
                @Schema(
                        description =
                                "Kept in the audit log until the account is gone. No personal data.")
                String reason,
        @NotBlank
                @Size(max = 64)
                @Schema(
                        description =
                                "The administrator's own TOTP code or one backup code. Works once.")
                String code) {}
