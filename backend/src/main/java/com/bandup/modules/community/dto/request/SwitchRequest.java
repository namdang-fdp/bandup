package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.NotNull;

public record SwitchRequest(@NotNull Boolean on) {}
