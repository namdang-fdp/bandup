package com.bandup.modules.identity.dto.request;

import com.bandup.modules.identity.enumType.SecurityAction;
import com.bandup.modules.identity.enumType.SecurityReason;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record SecurityActionRequest(
        @NotNull SecurityAction action,
        @NotNull @Schema(description = "Kept in the audit log") SecurityReason reason,
        @NotBlank
                @Size(max = 64)
                @Schema(
                        description =
                                "The administrator's own TOTP code or one backup code. Works once.")
                String code,
        @Size(max = 320)
                @Schema(
                        types = {"string", "null"},
                        description = "The user's address. Required for RESET_TWO_FACTOR.")
                String email) {}
