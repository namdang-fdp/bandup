package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.RoomPrivacy;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** A room from outside. Has no code: only members may pass that on. */
public record RoomCardResponse(
        UUID id,
        String name,
        @Schema(types = {"string", "null"}) String description,
        RoomPrivacy privacy,
        @Schema(
                        description = "Null when the account is gone",
                        types = {"string", "null"})
                String hostName,
        int members,
        int maxMembers,
        @Schema(description = "Members with the room open now") int present,
        @Schema(description = "Whether the reader is a member") boolean joined,
        @Schema(description = "Messages the reader has not seen; 0 outside") int unread) {}
