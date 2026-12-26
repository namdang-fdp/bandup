package com.bandup.modules.practice.speaking.dto.request;

import com.bandup.modules.practice.speaking.enumType.EndReason;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record RoomEndRequest(@NotNull EndReason reason, @Min(0) int seconds) {}
