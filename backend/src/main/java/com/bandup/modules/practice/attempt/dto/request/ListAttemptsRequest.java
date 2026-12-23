package com.bandup.modules.practice.attempt.dto.request;

import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.enumType.Skill;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Parameter;

public record ListAttemptsRequest(
        AttemptStatus status,
        UUID testId,
        @Parameter(description = "Attempts with at least one part of this skill") Skill skill,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(100) Integer size) {
    public ListAttemptsRequest {
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
