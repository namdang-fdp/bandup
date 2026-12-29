package com.bandup.modules.identity.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record CancelErasureRequest(
        @NotBlank
                @Size(max = 64)
                @Schema(
                        description =
                                "The administrator's own TOTP code or one backup code. Works once.")
                String code) {}
