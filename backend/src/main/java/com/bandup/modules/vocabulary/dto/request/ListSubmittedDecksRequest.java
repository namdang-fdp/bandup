package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import io.swagger.v3.oas.annotations.Parameter;

/** Also for the list of reports. */
public record ListSubmittedDecksRequest(
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(100) Integer size) {
    public ListSubmittedDecksRequest {
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
