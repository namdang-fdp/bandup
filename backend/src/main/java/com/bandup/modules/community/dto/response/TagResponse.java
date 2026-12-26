package com.bandup.modules.community.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record TagResponse(
        UUID id,
        String name,
        String slug,
        @Schema(description = "Public articles with this tag") long posts) {}
