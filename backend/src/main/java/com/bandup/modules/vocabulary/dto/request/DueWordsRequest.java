package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.ReviewDirection;

import jakarta.validation.constraints.NotNull;

public record DueWordsRequest(@NotNull ReviewDirection direction) {}
