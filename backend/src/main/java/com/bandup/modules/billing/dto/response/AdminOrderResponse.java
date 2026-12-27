package com.bandup.modules.billing.dto.response;

import com.bandup.modules.billing.enumType.OrderStatus;
import com.bandup.modules.billing.enumType.PaymentProblem;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AdminOrderResponse(
        UUID id,
        UUID userId,
        @Schema(description = "The number payOS shows") long orderCode,
        @Schema(example = "PRO") String planCode,
        String planName,
        @Schema(example = "99000") long amountVnd,
        OrderStatus status,
        Instant createdAt,
        @Schema(types = {"string", "null"}) Instant paidAt,
        @Schema(types = {"string", "null"}) Instant refundedAt,
        @Schema(
                        types = {"string", "null"},
                        description = "Money arrived that does not fit the order")
                PaymentProblem problem) {}
