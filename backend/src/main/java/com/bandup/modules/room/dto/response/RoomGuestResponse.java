package com.bandup.modules.room.dto.response;

import java.util.UUID;

/** Somebody who is not in the room: invited or not let back in. */
public record RoomGuestResponse(UUID userId, String displayName) {}
