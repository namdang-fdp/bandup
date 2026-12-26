package com.bandup.modules.community.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Someone who wrote something, for readers with a session. */
public record PersonResponse(
        UUID id,
        String displayName,
        @Schema(
                        types = {"string", "null"},
                        description = "Null while the public page is off")
                String handle,
        @Schema(
                        types = {"string", "null"},
                        description = "Works for five minutes")
                String avatarUrl) {}
