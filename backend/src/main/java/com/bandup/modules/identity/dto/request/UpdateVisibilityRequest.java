package com.bandup.modules.identity.dto.request;

import jakarta.validation.constraints.NotNull;

public record UpdateVisibilityRequest(@NotNull Boolean visible) {}
