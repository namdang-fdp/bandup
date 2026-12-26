package com.bandup.modules.room.entity;

import java.time.Instant;
import java.util.UUID;

/** When a room studies together next. */
public record RoomNextPlan(UUID roomId, Instant startsAt) {}
