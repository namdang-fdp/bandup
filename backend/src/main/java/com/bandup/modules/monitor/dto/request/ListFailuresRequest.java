package com.bandup.modules.monitor.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/** req is the id in the log and in the X-Request-Id header. */
public record ListFailuresRequest(
        @Size(max = 36) String req,
        UUID userId,
        @Min(0) @Max(10_000) Integer page,
        @Min(1) @Max(100) Integer size) {
    public ListFailuresRequest {
        if (req != null && req.isBlank()) req = null;
        if (page == null) page = 0;
        if (size == null) size = 20;
    }
}
