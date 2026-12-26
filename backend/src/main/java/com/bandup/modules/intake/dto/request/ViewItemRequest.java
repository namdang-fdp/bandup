package com.bandup.modules.intake.dto.request;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record ViewItemRequest(@NotNull UUID revision) {}
