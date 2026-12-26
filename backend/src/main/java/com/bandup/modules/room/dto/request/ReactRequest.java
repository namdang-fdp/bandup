package com.bandup.modules.room.dto.request;

import com.bandup.modules.room.enumType.ReactionKind;

import io.swagger.v3.oas.annotations.media.Schema;

public record ReactRequest(
        @Schema(description = "Left out, the reaction goes away") ReactionKind kind) {}
