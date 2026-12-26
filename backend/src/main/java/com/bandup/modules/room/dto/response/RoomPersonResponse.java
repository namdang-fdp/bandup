package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.RoomActivity;
import com.bandup.modules.room.enumType.RoomRole;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Picture and handle only of learners who show their page. */
public record RoomPersonResponse(
        UUID userId,
        String displayName,
        @Schema(types = {"string", "null"}) String avatarUrl,
        @Schema(types = {"string", "null"}) String handle,
        RoomRole role,
        boolean present,
        @Schema(
                        description = "Null when absent or hidden",
                        types = {"string", "null"})
                RoomActivity activity,
        @Schema(description = "Whether this is the reader") boolean me) {}
