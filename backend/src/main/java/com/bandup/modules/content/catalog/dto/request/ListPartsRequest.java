package com.bandup.modules.content.catalog.dto.request;

import com.bandup.modules.content.catalog.enumType.ExamCode;

import jakarta.validation.constraints.NotNull;

import io.swagger.v3.oas.annotations.Parameter;

public record ListPartsRequest(
        @NotNull ExamCode examCode,
        @Parameter(description = "True: the speaking parts instead of all the others")
                Boolean speaking) {}
