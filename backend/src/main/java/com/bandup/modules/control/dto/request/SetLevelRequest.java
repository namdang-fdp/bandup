package com.bandup.modules.control.dto.request;

import com.bandup.modules.control.enumType.FeatureLevel;

import jakarta.validation.constraints.NotNull;

public record SetLevelRequest(@NotNull FeatureLevel level) {}
