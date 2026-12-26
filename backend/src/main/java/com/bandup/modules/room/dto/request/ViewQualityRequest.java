package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.CallQuality;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record ViewQualityRequest(
        @NotEmpty @Size(max = 40) List<@NotNull UUID> viewIds, @NotNull CallQuality quality) {}
