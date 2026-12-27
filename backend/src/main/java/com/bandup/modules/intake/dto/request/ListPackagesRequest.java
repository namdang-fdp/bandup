package com.bandup.modules.intake.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

/** Defaults: page 0, size 20. */
public record ListPackagesRequest(
        @Size(max = 200) String senderRef,
        @Size(max = 50) String type,
        @Min(0) @Max(10_000) Integer page,
        @Min(1) @Max(50) Integer size) {
    public ListPackagesRequest {
        if (page == null) page = 0;
        if (size == null) size = 20;
    }
}
