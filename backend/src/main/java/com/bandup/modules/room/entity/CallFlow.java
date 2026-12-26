package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.CallQuality;
import com.bandup.modules.room.enumType.CallSource;

import java.util.UUID;

/** Something on its way from the provider to one browser, which is what costs money. */
public record CallFlow(UUID roomId, UUID userId, CallSource source, CallQuality quality) {}
