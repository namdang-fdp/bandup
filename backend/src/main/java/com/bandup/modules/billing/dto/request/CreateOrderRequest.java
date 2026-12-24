package com.bandup.modules.billing.dto.request;

import jakarta.validation.constraints.NotBlank;

import io.swagger.v3.oas.annotations.media.Schema;

public record CreateOrderRequest(@NotBlank @Schema(example = "PRO") String planCode) {}
