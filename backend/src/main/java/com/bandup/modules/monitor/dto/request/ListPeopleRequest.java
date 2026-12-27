package com.bandup.modules.monitor.dto.request;

import com.bandup.modules.monitor.enumType.PlanFilter;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * q is part of a name, a handle or an address. active keeps who came within so many days, away who
 * did not.
 */
public record ListPeopleRequest(
        @Size(max = 100) String q,
        @Pattern(regexp = "ACTIVE|SUSPENDED|DELETED") String status,
        @Pattern(regexp = "USER|CONTENT_REVIEWER|ADMIN") String role,
        PlanFilter plan,
        @Min(1) @Max(90) Integer active,
        @Min(1) @Max(90) Integer away,
        @Min(0) @Max(10_000) Integer page,
        @Min(1) @Max(100) Integer size) {
    public ListPeopleRequest {
        if (page == null) page = 0;
        if (size == null) size = 20;
    }
}
