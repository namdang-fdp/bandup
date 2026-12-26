package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.RoomPrivacy;
import com.bandup.modules.room.enumType.RoomStatus;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AdminRoomResponse(
        UUID id,
        String name,
        @Schema(types = {"string", "null"}) String description,
        RoomPrivacy privacy,
        RoomStatus status,
        @Schema(types = {"string", "null"}) String hostName,
        int members,
        int maxMembers,
        @Schema(description = "Members with the room open right now") int present,
        int openReports,
        Instant createdAt,
        Instant lastActiveAt) {}
