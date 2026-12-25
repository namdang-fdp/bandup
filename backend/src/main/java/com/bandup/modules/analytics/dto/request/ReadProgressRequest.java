package com.bandup.modules.analytics.dto.request;

import com.bandup.modules.analytics.enumType.ExamCode;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of the progress page. */
public record ReadProgressRequest(
        @NotNull ExamCode exam,
        @Size(max = 10)
                @Parameter(
                        description =
                                "Goal from the profile: B1, B2 or C1 for VSTEP, a band for IELTS. Without it there is no readiness")
                String target) {}
