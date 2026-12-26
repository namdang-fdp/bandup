package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.PlanRepeat;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record SavePlanRequest(
        @NotBlank @Size(max = 80) String title,
        @Schema(description = "The first start; a repeated plan keeps its hour in the host's zone")
                @NotNull
                Instant startsAt,
        @Min(10) @Max(480) int minutes,
        @NotNull PlanRepeat repeats,
        @Schema(
                        description = "A published test everybody takes",
                        types = {"string", "null"})
                UUID testId) {}
