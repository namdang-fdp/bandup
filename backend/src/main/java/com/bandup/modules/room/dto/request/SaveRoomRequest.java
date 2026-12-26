package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.RoomPrivacy;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SaveRoomRequest(
        @NotBlank @Size(max = 60) String name,
        @Size(max = 300) String description,
        @NotNull RoomPrivacy privacy,
        @Min(2) @Max(50) int maxMembers) {}
