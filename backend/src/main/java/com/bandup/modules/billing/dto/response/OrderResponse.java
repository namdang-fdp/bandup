package com.bandup.modules.billing.dto.response;

import com.bandup.modules.billing.enumType.OrderStatus;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record OrderResponse(
        UUID id,
        @Schema(description = "The number payOS shows; support asks for it") long orderCode,
        @Schema(example = "PRO") String planCode,
        String planName,
        @Schema(example = "99000") long amountVnd,
        @Schema(description = "Ask again until it is no longer PENDING") OrderStatus status,
        @Schema(
                        types = {"string", "null"},
                        description = "payOS page to pay on while the order is PENDING")
                String checkoutUrl,
        Instant expiresAt,
        @Schema(types = {"string", "null"}) Instant paidAt,
        @Schema(types = {"string", "null"}) Instant refundedAt,
        Instant createdAt) {}
