package com.bandup.modules.community.dto.request;

import com.bandup.modules.community.enumType.ReactionType;

import jakarta.validation.constraints.NotNull;

public record ReactRequest(@NotNull ReactionType type) {}
