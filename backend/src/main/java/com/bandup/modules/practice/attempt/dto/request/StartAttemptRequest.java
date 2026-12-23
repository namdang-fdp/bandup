package com.bandup.modules.practice.attempt.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import org.hibernate.validator.constraints.UniqueElements;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record StartAttemptRequest(
        @NotNull UUID testId,
        @NotEmpty
                @Size(max = 20)
                @UniqueElements
                @Schema(description = "Parts of the test to take, in any order")
                List<@NotNull UUID> sectionIds,
        @Min(60) @Max(86_400) @Schema(description = "Leave out to practise without a clock")
                Integer timeLimitSeconds) {}
