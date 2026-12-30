package com.bandup.modules.town.dto.request;

import com.bandup.modules.town.enumType.TomSpeaker;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record TomLineRequest(@NotNull TomSpeaker speaker, @NotBlank @Size(max = 300) String text) {}
