package com.bandup.modules.intake.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Defaults: page 0, size 20. */
public record ListReviewPackagesRequest(
        @Min(0) @Max(10_000) Integer page, @Min(1) @Max(50) Integer size) {
    public ListReviewPackagesRequest {
        if (page == null) page = 0;
        if (size == null) size = 20;
    }
}
