package com.bandup.modules.room.entity;

import com.bandup.modules.room.enumType.CallSource;

import java.util.UUID;

/** Something others in the call may ask for. */
public record CallOffer(UUID trackId, UUID userId, String line, CallSource source) {}
