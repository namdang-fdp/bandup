package com.bandup.modules.room.dto.request;

import jakarta.validation.constraints.NotNull;

public record AlleyChoiceRequest(@NotNull Boolean nameOnly) {}
