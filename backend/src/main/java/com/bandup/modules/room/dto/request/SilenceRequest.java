package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.CallSource;

import jakarta.validation.constraints.NotNull;

public record SilenceRequest(@NotNull CallSource source) {}
