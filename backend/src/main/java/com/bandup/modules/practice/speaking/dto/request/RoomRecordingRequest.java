package com.bandup.modules.practice.speaking.dto.request;

import jakarta.validation.constraints.Min;

public record RoomRecordingRequest(@Min(1) int turn) {}
