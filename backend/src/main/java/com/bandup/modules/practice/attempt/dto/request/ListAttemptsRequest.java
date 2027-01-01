package com.bandup.modules.practice.attempt.dto.request;

import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.enumType.Skill;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.Parameter;

public record ListAttemptsRequest(
        @Parameter(description = "One or more; all when left out") List<AttemptStatus> status,
        UUID testId,
        @Parameter(description = "Attempts with at least one part of this skill") Skill skill,
        AttemptMode mode,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(100) Integer size) {
    public ListAttemptsRequest {
        status = status == null || status.isEmpty() ? List.of(AttemptStatus.values()) : status;
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
