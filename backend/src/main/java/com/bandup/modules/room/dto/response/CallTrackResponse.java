package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.CallSource;

import java.util.UUID;

public record CallTrackResponse(UUID id, CallSource source, boolean muted) {}
