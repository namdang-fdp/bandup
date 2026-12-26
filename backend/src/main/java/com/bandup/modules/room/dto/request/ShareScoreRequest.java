package com.bandup.modules.room.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ShareScoreRequest(@NotNull UUID attemptId) {}
