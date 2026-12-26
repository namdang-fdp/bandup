package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.RoomPrivacy;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** A room as its members see it. */
public record RoomResponse(
        UUID id,
        String code,
        String name,
        @Schema(types = {"string", "null"}) String description,
        RoomPrivacy privacy,
        int maxMembers,
        UUID hostId,
        @Schema(description = "Whether the reader runs the room") boolean host,
        @Schema(description = "The topic to join on the socket") String topic) {}
