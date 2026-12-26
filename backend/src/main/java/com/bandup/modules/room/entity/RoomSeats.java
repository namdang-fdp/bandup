package com.bandup.modules.room.entity;

import java.util.UUID;

/** How many members a room has. */
public record RoomSeats(UUID roomId, long taken) {}
