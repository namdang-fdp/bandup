package com.bandup.modules.community.dto.response;

import com.bandup.modules.community.enumType.ReactionType;

import io.swagger.v3.oas.annotations.media.Schema;

/** What the public article does not say: everything that depends on the reader. */
public record PostForMeResponse(
        @Schema(types = {"string", "null"}) ReactionType reaction,
        boolean saved,
        @Schema(description = "Whether the reader wrote it") boolean own,
        PersonResponse author) {}
