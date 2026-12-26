package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.RoomView;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

/** The text and the page only matter for DISCOVER; the other two are short. */
public record ListRoomsRequest(
        @NotNull RoomView view,
        @Schema(description = "Part of the name or the description") @Size(max = 60) String q,
        @Schema(defaultValue = "0") @Min(0) @Max(1000) Integer page) {
    public ListRoomsRequest {
        if (q == null) q = "";
        if (page == null) page = 0;
    }
}
