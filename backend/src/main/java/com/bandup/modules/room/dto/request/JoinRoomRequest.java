package com.bandup.modules.room.dto.request;

import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record JoinRoomRequest(
        @Schema(description = "Only a private room asks for it") @Size(max = 20) String code) {}
