package com.bandup.modules.control.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import java.util.UUID;

/** targetId keeps what was done to one user or thing. */
public record ListActionsRequest(
        UUID targetId, @Min(0) @Max(10_000) Integer page, @Min(1) @Max(100) Integer size) {
    public ListActionsRequest {
        if (page == null) page = 0;
        if (size == null) size = 20;
    }
}
