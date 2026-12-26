package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of a list without filters. */
public record ListPageRequest(
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(50) Integer size) {
    public ListPageRequest {
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
