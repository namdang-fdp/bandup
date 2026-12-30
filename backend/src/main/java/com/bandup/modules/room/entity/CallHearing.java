package com.bandup.modules.room.entity;

import java.util.UUID;

/** Somebody in an alley getting somebody else's voice. */
public record CallHearing(UUID viewId, UUID roomId, UUID viewerId, UUID senderId) {}
