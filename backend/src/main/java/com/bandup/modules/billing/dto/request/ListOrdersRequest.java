package com.bandup.modules.billing.dto.request;

import com.bandup.modules.billing.enumType.OrderStatus;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import io.swagger.v3.oas.annotations.Parameter;

public record ListOrdersRequest(
        OrderStatus status,
        @Parameter(description = "The number payOS shows") Long orderCode,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(100) Integer size) {
    public ListOrdersRequest {
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
