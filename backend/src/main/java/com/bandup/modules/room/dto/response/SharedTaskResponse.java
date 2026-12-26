package com.bandup.modules.room.dto.response;

import java.util.UUID;

/** What somebody in the room shows of their day. */
public record SharedTaskResponse(
        UUID id, UUID userId, String displayName, String title, boolean done) {}
