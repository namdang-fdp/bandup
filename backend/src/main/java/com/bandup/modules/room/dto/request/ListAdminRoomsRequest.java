package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.RoomStatus;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record ListAdminRoomsRequest(
        @Schema(description = "Part of the name or the description") @Size(max = 60) String q,
        @Schema(description = "Default OPEN") RoomStatus status,
        @Schema(defaultValue = "0") @Min(0) @Max(100_000) Integer page,
        @Schema(defaultValue = "20") @Min(1) @Max(100) Integer size) {
    public ListAdminRoomsRequest {
        if (q == null) q = "";
        if (status == null) status = RoomStatus.OPEN;
        if (page == null) page = 0;
        if (size == null) size = 20;
    }
}
