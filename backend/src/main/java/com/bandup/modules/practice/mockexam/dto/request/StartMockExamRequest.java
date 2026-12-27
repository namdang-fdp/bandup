package com.bandup.modules.practice.mockexam.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record StartMockExamRequest(@NotNull UUID testId) {}
