package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.AlleyGesture;

import java.util.UUID;

/** Somebody waved. It is not kept anywhere. */
public record GestureResponse(UUID id, AlleyGesture gesture) {}
