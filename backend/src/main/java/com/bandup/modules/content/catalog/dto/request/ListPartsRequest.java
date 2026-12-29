package com.bandup.modules.content.catalog.dto.request;

import com.bandup.modules.content.catalog.enumType.ExamCode;

import jakarta.validation.constraints.NotNull;

public record ListPartsRequest(@NotNull ExamCode examCode) {}
