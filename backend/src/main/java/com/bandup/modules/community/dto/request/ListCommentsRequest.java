package com.bandup.modules.community.dto.request;

import com.bandup.modules.community.enumType.CommentOrder;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of the comments below an article or a test. */
public record ListCommentsRequest(
        @Parameter(description = "Default NEWEST") CommentOrder order,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(50) Integer size) {
    public ListCommentsRequest {
        order = order == null ? CommentOrder.NEWEST : order;
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
